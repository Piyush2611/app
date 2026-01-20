from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime
from bson import ObjectId
import httpx
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
import base64
import io
from PIL import Image
import json

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'wearwise_db')]

# API Keys
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
OPENWEATHER_API_KEY = os.environ.get('OPENWEATHER_API_KEY', 'demo')

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============= Models =============

class UserProfile(BaseModel):
    name: str
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    style_preference: Optional[str] = "casual"
    comfort_priority: Optional[int] = 5  # 1-5 scale
    walking_activity: Optional[str] = "moderate"  # low, moderate, high
    created_at: datetime = Field(default_factory=datetime.utcnow)

class UserProfileCreate(BaseModel):
    name: str
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    style_preference: Optional[str] = "casual"
    comfort_priority: Optional[int] = 5
    walking_activity: Optional[str] = "moderate"

class UserProfileUpdate(BaseModel):
    name: Optional[str] = None
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    style_preference: Optional[str] = None
    comfort_priority: Optional[int] = None
    walking_activity: Optional[str] = None

class WardrobeItemCreate(BaseModel):
    image_base64: str
    user_id: str

class WardrobeItem(BaseModel):
    id: str
    user_id: str
    image_base64: str
    type: str  # top, bottom, shoes, outerwear, accessory
    color: str
    season: List[str]  # spring, summer, fall, winter
    comfort_level: int  # 1-5
    formality: str  # casual, business_casual, formal
    tags: List[str]
    last_worn: Optional[datetime] = None
    wear_count: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)

class OutfitGenerate(BaseModel):
    user_id: str
    occasion: Optional[str] = "daily"
    mood: Optional[str] = None

class OutfitResponse(BaseModel):
    items: List[Dict[str, Any]]
    weather: Dict[str, Any]
    recommendation: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

class OutfitFeedback(BaseModel):
    outfit_id: str
    user_id: str
    feedback: str  # loved, okay, not_great

# ============= Helper Functions =============

def validate_base64_image(image_base64: str) -> bool:
    """Validate and check if base64 string is a valid image"""
    try:
        if ',' in image_base64:
            image_base64 = image_base64.split(',')[1]
        img_data = base64.b64decode(image_base64)
        img = Image.open(io.BytesIO(img_data))
        # Validate format
        if img.format not in ['JPEG', 'PNG', 'WEBP']:
            return False
        return True
    except Exception as e:
        logger.error(f"Image validation error: {str(e)}")
        return False

async def analyze_clothing_with_ai(image_base64: str) -> Dict[str, Any]:
    """Use OpenAI Vision to analyze clothing item"""
    try:
        # Clean base64 string
        if ',' in image_base64:
            image_base64 = image_base64.split(',')[1]
        
        # Create chat instance
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"clothing_analysis_{datetime.utcnow().timestamp()}",
            system_message="You are a fashion and clothing analysis expert. Analyze clothing items and provide structured data."
        ).with_model("openai", "gpt-5.2")
        
        # Create image content
        image_content = ImageContent(image_base64=image_base64)
        
        # Analysis prompt
        prompt = """Analyze this clothing item and provide a JSON response with the following structure:
{
  "type": "top/bottom/shoes/outerwear/accessory",
  "color": "primary color name",
  "season": ["spring", "summer", "fall", "winter"],
  "comfort_level": 1-5 (5 being most comfortable),
  "formality": "casual/business_casual/formal",
  "tags": ["tag1", "tag2", "tag3"]
}

Consider:
- Type: What category of clothing is this?
- Color: What is the dominant color?
- Season: Which seasons is this appropriate for? (can be multiple)
- Comfort: How comfortable does this appear? (walking, all-day wear)
- Formality: What's the dress code level?
- Tags: Descriptive keywords (e.g., "breathable", "waterproof", "stretchy", "denim", "cotton")

Respond ONLY with valid JSON, no additional text."""
        
        user_message = UserMessage(
            text=prompt,
            file_contents=[image_content]
        )
        
        response = await chat.send_message(user_message)
        
        # Parse JSON response
        response_text = response.strip()
        if response_text.startswith('```json'):
            response_text = response_text[7:]
        if response_text.endswith('```'):
            response_text = response_text[:-3]
        response_text = response_text.strip()
        
        analysis_data = json.loads(response_text)
        logger.info(f"AI Analysis result: {analysis_data}")
        return analysis_data
        
    except Exception as e:
        logger.error(f"AI analysis error: {str(e)}")
        # Return default values on error
        return {
            "type": "top",
            "color": "unknown",
            "season": ["spring", "summer", "fall", "winter"],
            "comfort_level": 3,
            "formality": "casual",
            "tags": ["unanalyzed"]
        }

async def get_weather(latitude: float, longitude: float) -> Dict[str, Any]:
    """Get weather data from OpenWeatherMap"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://api.openweathermap.org/data/2.5/weather",
                params={
                    "lat": latitude,
                    "lon": longitude,
                    "appid": OPENWEATHER_API_KEY,
                    "units": "metric"
                },
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                return {
                    "temperature": data["main"]["temp"],
                    "feels_like": data["main"]["feels_like"],
                    "condition": data["weather"][0]["main"],
                    "description": data["weather"][0]["description"],
                    "humidity": data["main"]["humidity"],
                    "wind_speed": data["wind"]["speed"]
                }
            else:
                # Return demo weather if API fails
                return {
                    "temperature": 22,
                    "feels_like": 20,
                    "condition": "Clear",
                    "description": "clear sky",
                    "humidity": 60,
                    "wind_speed": 3.5
                }
    except Exception as e:
        logger.error(f"Weather API error: {str(e)}")
        # Return demo weather on error
        return {
            "temperature": 22,
            "feels_like": 20,
            "condition": "Clear",
            "description": "clear sky",
            "humidity": 60,
            "wind_speed": 3.5
        }

async def generate_outfit_with_ai(wardrobe_items: List[Dict], weather: Dict, user_profile: Dict) -> str:
    """Generate outfit recommendation using AI"""
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"outfit_gen_{datetime.utcnow().timestamp()}",
            system_message="You are a personal stylist focused on practical, comfortable daily outfits."
        ).with_model("openai", "gpt-5.2")
        
        # Build wardrobe summary
        wardrobe_summary = []
        for idx, item in enumerate(wardrobe_items):
            wardrobe_summary.append(
                f"Item {idx}: {item['type']} - {item['color']}, "
                f"comfort: {item['comfort_level']}/5, formality: {item['formality']}, "
                f"last worn: {item.get('last_worn', 'never')}"
            )
        
        prompt = f"""Generate a comfortable and practical outfit recommendation.

Weather:
- Temperature: {weather['temperature']}°C (feels like {weather['feels_like']}°C)
- Condition: {weather['condition']} - {weather['description']}
- Humidity: {weather['humidity']}%
- Wind: {weather['wind_speed']} m/s

User Profile:
- Style: {user_profile.get('style_preference', 'casual')}
- Comfort Priority: {user_profile.get('comfort_priority', 5)}/5
- Activity Level: {user_profile.get('walking_activity', 'moderate')}

Available Wardrobe Items:
{chr(10).join(wardrobe_summary)}

Create an outfit selecting items by their index numbers (e.g., "Item 0, Item 3, Item 7").
Consider:
1. Weather appropriateness
2. Comfort for walking and daily activities
3. Color coordination
4. Avoid recently worn items when possible
5. Balance of top, bottom, shoes, and outerwear if needed

Provide:
1. Selected items (list indices)
2. Brief reasoning (2-3 sentences)

Format: 
ITEMS: [list of item indices]
REASONING: [your explanation]"""
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        return response
        
    except Exception as e:
        logger.error(f"Outfit generation error: {str(e)}")
        return "ITEMS: [0, 1, 2]\nREASONING: Selected a comfortable outfit based on your wardrobe."

# ============= API Endpoints =============

@api_router.get("/")
async def root():
    return {"message": "WearWise API", "version": "1.0.0"}

# User Profile Endpoints
@api_router.post("/users/onboard")
async def create_user(user_data: UserProfileCreate):
    """Create a new user profile"""
    try:
        user_dict = user_data.dict()
        user_dict['created_at'] = datetime.utcnow()
        
        result = await db.users.insert_one(user_dict)
        user_dict['id'] = str(result.inserted_id)
        
        return {"success": True, "user_id": user_dict['id']}
    except Exception as e:
        logger.error(f"User creation error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/users/{user_id}")
async def get_user(user_id: str):
    """Get user profile"""
    try:
        user = await db.users.find_one({"_id": ObjectId(user_id)})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        user['id'] = str(user['_id'])
        del user['_id']
        return user
    except Exception as e:
        logger.error(f"Get user error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.put("/users/{user_id}")
async def update_user(user_id: str, update_data: UserProfileUpdate):
    """Update user profile"""
    try:
        update_dict = {k: v for k, v in update_data.dict().items() if v is not None}
        
        if update_dict:
            await db.users.update_one(
                {"_id": ObjectId(user_id)},
                {"$set": update_dict}
            )
        
        return {"success": True}
    except Exception as e:
        logger.error(f"Update user error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Wardrobe Endpoints
@api_router.post("/wardrobe/items")
async def add_wardrobe_item(item_data: WardrobeItemCreate):
    """Add a wardrobe item with AI analysis"""
    try:
        # Validate image
        if not validate_base64_image(item_data.image_base64):
            raise HTTPException(status_code=400, detail="Invalid image format. Use JPEG, PNG, or WEBP.")
        
        # Analyze with AI
        logger.info("Analyzing clothing item with AI...")
        analysis = await analyze_clothing_with_ai(item_data.image_base64)
        
        # Create wardrobe item
        item_dict = {
            "user_id": item_data.user_id,
            "image_base64": item_data.image_base64,
            "type": analysis["type"],
            "color": analysis["color"],
            "season": analysis["season"],
            "comfort_level": analysis["comfort_level"],
            "formality": analysis["formality"],
            "tags": analysis["tags"],
            "last_worn": None,
            "wear_count": 0,
            "created_at": datetime.utcnow()
        }
        
        result = await db.wardrobe_items.insert_one(item_dict)
        item_dict['id'] = str(result.inserted_id)
        del item_dict['_id']
        
        logger.info(f"Wardrobe item added: {item_dict['id']}")
        return {"success": True, "item": item_dict}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Add wardrobe item error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/wardrobe/items/{user_id}")
async def get_wardrobe_items(user_id: str, type: Optional[str] = None):
    """Get all wardrobe items for a user"""
    try:
        query = {"user_id": user_id}
        if type:
            query["type"] = type
        
        items = await db.wardrobe_items.find(query).to_list(1000)
        
        for item in items:
            item['id'] = str(item['_id'])
            del item['_id']
        
        return {"items": items}
    except Exception as e:
        logger.error(f"Get wardrobe items error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.delete("/wardrobe/items/{item_id}")
async def delete_wardrobe_item(item_id: str):
    """Delete a wardrobe item"""
    try:
        result = await db.wardrobe_items.delete_one({"_id": ObjectId(item_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Item not found")
        return {"success": True}
    except Exception as e:
        logger.error(f"Delete wardrobe item error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Outfit Generation Endpoints
@api_router.post("/outfits/generate")
async def generate_outfit(outfit_request: OutfitGenerate):
    """Generate daily outfit recommendation"""
    try:
        # Get user profile
        user = await db.users.find_one({"_id": ObjectId(outfit_request.user_id)})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        # Get weather
        latitude = user.get('latitude', 37.7749)  # Default to SF
        longitude = user.get('longitude', -122.4194)
        weather = await get_weather(latitude, longitude)
        
        # Get wardrobe items
        wardrobe_items = await db.wardrobe_items.find({"user_id": outfit_request.user_id}).to_list(1000)
        
        if len(wardrobe_items) < 2:
            raise HTTPException(status_code=400, detail="Need at least 2 wardrobe items to generate outfit")
        
        # Convert ObjectId to string for items
        for item in wardrobe_items:
            item['id'] = str(item['_id'])
        
        # Generate outfit with AI
        logger.info("Generating outfit with AI...")
        recommendation = await generate_outfit_with_ai(wardrobe_items, weather, user)
        
        # Parse recommendation
        selected_items = []
        reasoning = recommendation
        
        try:
            lines = recommendation.split('\n')
            for line in lines:
                if line.startswith('ITEMS:'):
                    # Extract item indices
                    items_str = line.replace('ITEMS:', '').strip()
                    items_str = items_str.replace('[', '').replace(']', '')
                    indices = [int(i.strip()) for i in items_str.split(',') if i.strip().isdigit()]
                    selected_items = [wardrobe_items[i] for i in indices if i < len(wardrobe_items)]
                elif line.startswith('REASONING:'):
                    reasoning = line.replace('REASONING:', '').strip()
        except Exception as e:
            logger.error(f"Parsing recommendation error: {str(e)}")
        
        # If no items were selected, use fallback logic
        if not selected_items:
            logger.info("No items parsed from AI response, using fallback selection")
            selected_items = wardrobe_items[:min(3, len(wardrobe_items))]
            if not reasoning or reasoning == recommendation:
                reasoning = "Selected a comfortable outfit from your wardrobe based on weather conditions."
        
        # Update wear statistics
        for item in selected_items:
            await db.wardrobe_items.update_one(
                {"_id": item['_id']},
                {
                    "$set": {"last_worn": datetime.utcnow()},
                    "$inc": {"wear_count": 1}
                }
            )
        
        # Store outfit history
        outfit_history = {
            "user_id": outfit_request.user_id,
            "date": datetime.utcnow(),
            "items": [str(item['_id']) for item in selected_items],
            "weather": weather,
            "recommendation": reasoning,
            "feedback": None
        }
        result = await db.outfit_history.insert_one(outfit_history)
        outfit_history['id'] = str(result.inserted_id)
        
        # Clean up items for response
        response_items = []
        for item in selected_items:
            item_copy = dict(item)
            item_copy['id'] = str(item_copy['_id'])
            del item_copy['_id']
            response_items.append(item_copy)
        
        return {
            "outfit_id": outfit_history['id'],
            "items": response_items,
            "weather": weather,
            "recommendation": reasoning
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Generate outfit error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/outfits/history/{user_id}")
async def get_outfit_history(user_id: str, limit: int = 30):
    """Get outfit history for user"""
    try:
        history = await db.outfit_history.find(
            {"user_id": user_id}
        ).sort("date", -1).limit(limit).to_list(limit)
        
        for entry in history:
            entry['id'] = str(entry['_id'])
            del entry['_id']
        
        return {"history": history}
    except Exception as e:
        logger.error(f"Get outfit history error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/outfits/feedback")
async def submit_outfit_feedback(feedback: OutfitFeedback):
    """Submit feedback on outfit"""
    try:
        await db.outfit_history.update_one(
            {"_id": ObjectId(feedback.outfit_id)},
            {"$set": {"feedback": feedback.feedback}}
        )
        return {"success": True}
    except Exception as e:
        logger.error(f"Submit feedback error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Weather Endpoint
@api_router.get("/weather")
async def get_weather_data(latitude: float, longitude: float):
    """Get current weather"""
    try:
        weather = await get_weather(latitude, longitude)
        return weather
    except Exception as e:
        logger.error(f"Weather endpoint error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
