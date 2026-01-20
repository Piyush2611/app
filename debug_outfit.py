#!/usr/bin/env python3
"""
Debug outfit generation issue
"""

import asyncio
import aiohttp
import json
import logging

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

BASE_URL = "https://wearwise-15.preview.emergentagent.com/api"

async def debug_outfit_generation():
    """Debug the outfit generation issue"""
    
    async with aiohttp.ClientSession() as session:
        # First, let's get the user we created
        user_id = "696f9a3fcb66d1664dde90c4"  # From previous test
        
        # Check wardrobe items
        async with session.get(f"{BASE_URL}/wardrobe/items/{user_id}") as response:
            if response.status == 200:
                data = await response.json()
                items = data.get("items", [])
                logger.info(f"Found {len(items)} wardrobe items:")
                for item in items:
                    logger.info(f"  - {item['id']}: {item['type']} ({item['color']})")
            else:
                logger.error(f"Failed to get wardrobe items: {response.status}")
                return
        
        # Try outfit generation with detailed logging
        outfit_data = {
            "user_id": user_id,
            "occasion": "work",
            "mood": "confident"
        }
        
        async with session.post(f"{BASE_URL}/outfits/generate", json=outfit_data) as response:
            logger.info(f"Outfit generation response status: {response.status}")
            
            if response.status == 200:
                data = await response.json()
                logger.info(f"Response data keys: {list(data.keys())}")
                
                if "items" in data:
                    items = data["items"]
                    logger.info(f"Generated outfit has {len(items)} items:")
                    for item in items:
                        logger.info(f"  - {item.get('id', 'NO_ID')}: {item.get('type', 'NO_TYPE')} ({item.get('color', 'NO_COLOR')})")
                
                if "recommendation" in data:
                    logger.info(f"Recommendation: {data['recommendation']}")
                
                logger.info(f"Full response: {json.dumps(data, indent=2, default=str)}")
            else:
                error_text = await response.text()
                logger.error(f"Outfit generation failed: {response.status} - {error_text}")

if __name__ == "__main__":
    asyncio.run(debug_outfit_generation())