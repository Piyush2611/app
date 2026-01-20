#!/usr/bin/env python3
"""
WearWise Backend API Test Suite
Tests all backend endpoints with realistic data and proper error handling
"""

import asyncio
import aiohttp
import base64
import json
import logging
from datetime import datetime
from typing import Dict, Any, Optional
import io
from PIL import Image

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Backend URL from frontend .env
BASE_URL = "https://wearwise-15.preview.emergentagent.com/api"

class WearWiseAPITester:
    def __init__(self):
        self.session = None
        self.test_user_id = None
        self.test_item_ids = []
        self.test_outfit_id = None
        
    async def __aenter__(self):
        self.session = aiohttp.ClientSession()
        return self
        
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        if self.session:
            await self.session.close()
    
    def create_test_clothing_image(self, clothing_type: str = "shirt") -> str:
        """Create a simple test clothing image in base64 format"""
        # Create a 200x200 image with some visual features
        img = Image.new('RGB', (200, 200), color='white')
        pixels = img.load()
        
        # Add some visual features based on clothing type
        if clothing_type == "shirt":
            # Create a shirt-like pattern with blue color and some texture
            for x in range(200):
                for y in range(200):
                    if 50 < y < 150:  # Main body area
                        if 60 < x < 140:  # Shirt body
                            pixels[x, y] = (70, 130, 180)  # Steel blue
                        elif 40 < x < 60 or 140 < x < 160:  # Sleeves
                            pixels[x, y] = (100, 149, 237)  # Cornflower blue
                    elif 30 < y < 50:  # Collar area
                        if 80 < x < 120:
                            pixels[x, y] = (25, 25, 112)  # Midnight blue
        elif clothing_type == "jeans":
            # Create jeans-like pattern
            for x in range(200):
                for y in range(200):
                    if 40 < x < 160:  # Jeans width
                        base_color = (72, 61, 139)  # Dark slate blue (denim-like)
                        # Add some texture variation
                        variation = (y % 10) * 2
                        pixels[x, y] = (base_color[0] + variation, base_color[1] + variation, base_color[2] + variation)
        elif clothing_type == "sneakers":
            # Create sneaker-like pattern
            for x in range(200):
                for y in range(200):
                    if 20 < x < 180 and 100 < y < 180:  # Shoe body
                        pixels[x, y] = (255, 255, 255)  # White sneaker
                    elif 20 < x < 180 and 80 < y < 100:  # Shoe sole
                        pixels[x, y] = (139, 69, 19)  # Saddle brown
        
        # Convert to base64
        buffer = io.BytesIO()
        img.save(buffer, format='JPEG')
        img_data = buffer.getvalue()
        return base64.b64encode(img_data).decode('utf-8')
    
    async def test_api_health(self) -> bool:
        """Test if API is accessible"""
        try:
            async with self.session.get(f"{BASE_URL}/") as response:
                if response.status == 200:
                    data = await response.json()
                    logger.info(f"✅ API Health Check: {data}")
                    return True
                else:
                    logger.error(f"❌ API Health Check failed: {response.status}")
                    return False
        except Exception as e:
            logger.error(f"❌ API Health Check error: {str(e)}")
            return False
    
    async def test_user_onboarding(self) -> bool:
        """Test POST /api/users/onboard"""
        try:
            user_data = {
                "name": "Sarah Johnson",
                "location": "San Francisco, CA",
                "latitude": 37.7749,
                "longitude": -122.4194,
                "style_preference": "business_casual",
                "comfort_priority": 4,
                "walking_activity": "high"
            }
            
            async with self.session.post(f"{BASE_URL}/users/onboard", json=user_data) as response:
                if response.status == 200:
                    data = await response.json()
                    if data.get("success") and data.get("user_id"):
                        self.test_user_id = data["user_id"]
                        logger.info(f"✅ User Onboarding: Created user {self.test_user_id}")
                        return True
                    else:
                        logger.error(f"❌ User Onboarding: Invalid response format: {data}")
                        return False
                else:
                    error_text = await response.text()
                    logger.error(f"❌ User Onboarding failed: {response.status} - {error_text}")
                    return False
        except Exception as e:
            logger.error(f"❌ User Onboarding error: {str(e)}")
            return False
    
    async def test_get_user_profile(self) -> bool:
        """Test GET /api/users/{user_id}"""
        if not self.test_user_id:
            logger.error("❌ Get User Profile: No test user ID available")
            return False
            
        try:
            async with self.session.get(f"{BASE_URL}/users/{self.test_user_id}") as response:
                if response.status == 200:
                    data = await response.json()
                    if data.get("name") == "Sarah Johnson":
                        logger.info(f"✅ Get User Profile: Retrieved user data successfully")
                        return True
                    else:
                        logger.error(f"❌ Get User Profile: Unexpected user data: {data}")
                        return False
                else:
                    error_text = await response.text()
                    logger.error(f"❌ Get User Profile failed: {response.status} - {error_text}")
                    return False
        except Exception as e:
            logger.error(f"❌ Get User Profile error: {str(e)}")
            return False
    
    async def test_update_user_profile(self) -> bool:
        """Test PUT /api/users/{user_id}"""
        if not self.test_user_id:
            logger.error("❌ Update User Profile: No test user ID available")
            return False
            
        try:
            update_data = {
                "style_preference": "casual",
                "comfort_priority": 5
            }
            
            async with self.session.put(f"{BASE_URL}/users/{self.test_user_id}", json=update_data) as response:
                if response.status == 200:
                    data = await response.json()
                    if data.get("success"):
                        logger.info(f"✅ Update User Profile: Updated successfully")
                        return True
                    else:
                        logger.error(f"❌ Update User Profile: Invalid response: {data}")
                        return False
                else:
                    error_text = await response.text()
                    logger.error(f"❌ Update User Profile failed: {response.status} - {error_text}")
                    return False
        except Exception as e:
            logger.error(f"❌ Update User Profile error: {str(e)}")
            return False
    
    async def test_add_wardrobe_item(self, clothing_type: str = "shirt") -> bool:
        """Test POST /api/wardrobe/items with AI analysis"""
        if not self.test_user_id:
            logger.error("❌ Add Wardrobe Item: No test user ID available")
            return False
            
        try:
            # Create test clothing image
            image_base64 = self.create_test_clothing_image(clothing_type)
            
            item_data = {
                "user_id": self.test_user_id,
                "image_base64": f"data:image/jpeg;base64,{image_base64}"
            }
            
            async with self.session.post(f"{BASE_URL}/wardrobe/items", json=item_data) as response:
                if response.status == 200:
                    data = await response.json()
                    if data.get("success") and data.get("item"):
                        item = data["item"]
                        item_id = item.get("id")
                        if item_id:
                            self.test_item_ids.append(item_id)
                        
                        # Verify AI analysis results
                        required_fields = ["type", "color", "season", "comfort_level", "formality", "tags"]
                        missing_fields = [field for field in required_fields if field not in item]
                        
                        if missing_fields:
                            logger.error(f"❌ Add Wardrobe Item ({clothing_type}): Missing AI analysis fields: {missing_fields}")
                            return False
                        
                        logger.info(f"✅ Add Wardrobe Item ({clothing_type}): Added item {item_id}")
                        logger.info(f"   AI Analysis: type={item['type']}, color={item['color']}, formality={item['formality']}")
                        return True
                    else:
                        logger.error(f"❌ Add Wardrobe Item ({clothing_type}): Invalid response format: {data}")
                        return False
                else:
                    error_text = await response.text()
                    logger.error(f"❌ Add Wardrobe Item ({clothing_type}) failed: {response.status} - {error_text}")
                    return False
        except Exception as e:
            logger.error(f"❌ Add Wardrobe Item ({clothing_type}) error: {str(e)}")
            return False
    
    async def test_get_wardrobe_items(self) -> bool:
        """Test GET /api/wardrobe/items/{user_id}"""
        if not self.test_user_id:
            logger.error("❌ Get Wardrobe Items: No test user ID available")
            return False
            
        try:
            async with self.session.get(f"{BASE_URL}/wardrobe/items/{self.test_user_id}") as response:
                if response.status == 200:
                    data = await response.json()
                    items = data.get("items", [])
                    if len(items) >= 2:  # We should have added at least 2 items
                        logger.info(f"✅ Get Wardrobe Items: Retrieved {len(items)} items")
                        return True
                    else:
                        logger.error(f"❌ Get Wardrobe Items: Expected at least 2 items, got {len(items)}")
                        return False
                else:
                    error_text = await response.text()
                    logger.error(f"❌ Get Wardrobe Items failed: {response.status} - {error_text}")
                    return False
        except Exception as e:
            logger.error(f"❌ Get Wardrobe Items error: {str(e)}")
            return False
    
    async def test_weather_endpoint(self) -> bool:
        """Test GET /api/weather"""
        try:
            params = {
                "latitude": 37.7749,
                "longitude": -122.4194
            }
            
            async with self.session.get(f"{BASE_URL}/weather", params=params) as response:
                if response.status == 200:
                    data = await response.json()
                    required_fields = ["temperature", "feels_like", "condition", "description", "humidity", "wind_speed"]
                    missing_fields = [field for field in required_fields if field not in data]
                    
                    if missing_fields:
                        logger.error(f"❌ Weather Endpoint: Missing fields: {missing_fields}")
                        return False
                    
                    logger.info(f"✅ Weather Endpoint: {data['temperature']}°C, {data['condition']} - {data['description']}")
                    return True
                else:
                    error_text = await response.text()
                    logger.error(f"❌ Weather Endpoint failed: {response.status} - {error_text}")
                    return False
        except Exception as e:
            logger.error(f"❌ Weather Endpoint error: {str(e)}")
            return False
    
    async def test_outfit_generation(self) -> bool:
        """Test POST /api/outfits/generate"""
        if not self.test_user_id:
            logger.error("❌ Outfit Generation: No test user ID available")
            return False
            
        if len(self.test_item_ids) < 2:
            logger.error("❌ Outfit Generation: Need at least 2 wardrobe items")
            return False
            
        try:
            outfit_data = {
                "user_id": self.test_user_id,
                "occasion": "work",
                "mood": "confident"
            }
            
            async with self.session.post(f"{BASE_URL}/outfits/generate", json=outfit_data) as response:
                if response.status == 200:
                    data = await response.json()
                    required_fields = ["outfit_id", "items", "weather", "recommendation"]
                    missing_fields = [field for field in required_fields if field not in data]
                    
                    if missing_fields:
                        logger.error(f"❌ Outfit Generation: Missing fields: {missing_fields}")
                        return False
                    
                    self.test_outfit_id = data["outfit_id"]
                    items = data["items"]
                    
                    if len(items) == 0:
                        logger.error(f"❌ Outfit Generation: No items in generated outfit")
                        return False
                    
                    logger.info(f"✅ Outfit Generation: Generated outfit {self.test_outfit_id} with {len(items)} items")
                    logger.info(f"   Recommendation: {data['recommendation'][:100]}...")
                    return True
                else:
                    error_text = await response.text()
                    logger.error(f"❌ Outfit Generation failed: {response.status} - {error_text}")
                    return False
        except Exception as e:
            logger.error(f"❌ Outfit Generation error: {str(e)}")
            return False
    
    async def test_outfit_history(self) -> bool:
        """Test GET /api/outfits/history/{user_id}"""
        if not self.test_user_id:
            logger.error("❌ Outfit History: No test user ID available")
            return False
            
        try:
            async with self.session.get(f"{BASE_URL}/outfits/history/{self.test_user_id}") as response:
                if response.status == 200:
                    data = await response.json()
                    history = data.get("history", [])
                    if len(history) >= 1:  # Should have at least the outfit we just generated
                        logger.info(f"✅ Outfit History: Retrieved {len(history)} outfit(s)")
                        return True
                    else:
                        logger.error(f"❌ Outfit History: Expected at least 1 outfit, got {len(history)}")
                        return False
                else:
                    error_text = await response.text()
                    logger.error(f"❌ Outfit History failed: {response.status} - {error_text}")
                    return False
        except Exception as e:
            logger.error(f"❌ Outfit History error: {str(e)}")
            return False
    
    async def test_outfit_feedback(self) -> bool:
        """Test POST /api/outfits/feedback"""
        if not self.test_outfit_id:
            logger.error("❌ Outfit Feedback: No test outfit ID available")
            return False
            
        try:
            feedback_data = {
                "outfit_id": self.test_outfit_id,
                "user_id": self.test_user_id,
                "feedback": "loved"
            }
            
            async with self.session.post(f"{BASE_URL}/outfits/feedback", json=feedback_data) as response:
                if response.status == 200:
                    data = await response.json()
                    if data.get("success"):
                        logger.info(f"✅ Outfit Feedback: Submitted feedback successfully")
                        return True
                    else:
                        logger.error(f"❌ Outfit Feedback: Invalid response: {data}")
                        return False
                else:
                    error_text = await response.text()
                    logger.error(f"❌ Outfit Feedback failed: {response.status} - {error_text}")
                    return False
        except Exception as e:
            logger.error(f"❌ Outfit Feedback error: {str(e)}")
            return False
    
    async def test_delete_wardrobe_item(self) -> bool:
        """Test DELETE /api/wardrobe/items/{item_id}"""
        if not self.test_item_ids:
            logger.error("❌ Delete Wardrobe Item: No test item IDs available")
            return False
            
        try:
            item_id = self.test_item_ids[0]  # Delete the first item
            
            async with self.session.delete(f"{BASE_URL}/wardrobe/items/{item_id}") as response:
                if response.status == 200:
                    data = await response.json()
                    if data.get("success"):
                        logger.info(f"✅ Delete Wardrobe Item: Deleted item {item_id}")
                        return True
                    else:
                        logger.error(f"❌ Delete Wardrobe Item: Invalid response: {data}")
                        return False
                else:
                    error_text = await response.text()
                    logger.error(f"❌ Delete Wardrobe Item failed: {response.status} - {error_text}")
                    return False
        except Exception as e:
            logger.error(f"❌ Delete Wardrobe Item error: {str(e)}")
            return False

async def run_all_tests():
    """Run all WearWise backend API tests"""
    logger.info("🚀 Starting WearWise Backend API Tests")
    logger.info(f"Testing against: {BASE_URL}")
    
    test_results = {}
    
    async with WearWiseAPITester() as tester:
        # Priority 1 - Core Functionality Tests
        logger.info("\n📋 PRIORITY 1 - CORE FUNCTIONALITY TESTS")
        
        test_results["api_health"] = await tester.test_api_health()
        test_results["user_onboarding"] = await tester.test_user_onboarding()
        
        # Add multiple wardrobe items for comprehensive testing
        test_results["add_shirt"] = await tester.test_add_wardrobe_item("shirt")
        test_results["add_jeans"] = await tester.test_add_wardrobe_item("jeans")
        test_results["add_sneakers"] = await tester.test_add_wardrobe_item("sneakers")
        
        test_results["outfit_generation"] = await tester.test_outfit_generation()
        
        # Priority 2 - CRUD Operations
        logger.info("\n📋 PRIORITY 2 - CRUD OPERATIONS")
        
        test_results["get_user_profile"] = await tester.test_get_user_profile()
        test_results["update_user_profile"] = await tester.test_update_user_profile()
        test_results["get_wardrobe_items"] = await tester.test_get_wardrobe_items()
        test_results["delete_wardrobe_item"] = await tester.test_delete_wardrobe_item()
        test_results["outfit_history"] = await tester.test_outfit_history()
        test_results["outfit_feedback"] = await tester.test_outfit_feedback()
        
        # Priority 3 - Utilities
        logger.info("\n📋 PRIORITY 3 - UTILITIES")
        
        test_results["weather_endpoint"] = await tester.test_weather_endpoint()
    
    # Summary
    logger.info("\n📊 TEST RESULTS SUMMARY")
    logger.info("=" * 50)
    
    passed_tests = []
    failed_tests = []
    
    for test_name, result in test_results.items():
        status = "✅ PASS" if result else "❌ FAIL"
        logger.info(f"{test_name}: {status}")
        
        if result:
            passed_tests.append(test_name)
        else:
            failed_tests.append(test_name)
    
    logger.info(f"\nTotal Tests: {len(test_results)}")
    logger.info(f"Passed: {len(passed_tests)}")
    logger.info(f"Failed: {len(failed_tests)}")
    
    if failed_tests:
        logger.info(f"\nFailed Tests: {', '.join(failed_tests)}")
    
    return test_results

if __name__ == "__main__":
    asyncio.run(run_all_tests())