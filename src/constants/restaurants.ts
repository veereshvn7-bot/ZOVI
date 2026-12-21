import type { Restaurant, SavedAddress } from '../types.ts';

export const MERCHANT_UPI_ID = '8050006069@upi';
export const MERCHANT_UPI_NAME = 'ZOvi Food Delivery';

export const CUISINE_CATEGORIES = [
  { id: 'All', label: 'All', subtitle: 'Top Picks' },
  { id: 'Biryani', label: 'Biryani', subtitle: 'Dum & Handi' },
  { id: 'North Indian', label: 'North Indian', subtitle: 'Curries & Naan' },
  { id: 'Pizza', label: 'Pizza', subtitle: 'Wood-Fired' },
  { id: 'Burgers', label: 'Burgers', subtitle: 'Smash & Fries' },
  { id: 'South Indian', label: 'South Indian', subtitle: 'Dosa & Idli' },
  { id: 'Desserts', label: 'Desserts', subtitle: 'Mithai & Sweets' },
] as const;

export const PROMO_CODES = [
  {
    code: 'ZOVI100',
    title: 'Flat ₹100 off on orders above ₹299',
    minOrder: 299,
    discountType: 'flat' as const,
    value: 100,
  },
  {
    code: 'TRYNEW',
    title: '20% off up to ₹80 on your order',
    minOrder: 199,
    discountType: 'percent' as const,
    value: 20,
    maxDiscount: 80,
  },
  {
    code: 'FREEDEL',
    title: 'Zero delivery fee on orders above ₹149',
    minOrder: 149,
    discountType: 'free_delivery' as const,
    value: 0,
  },
];

export const DEFAULT_ADDRESSES: SavedAddress[] = [
  {
    id: 'addr-jewargi',
    label: 'Home',
    line1: 'Main Road, Near Bus Stand, Jewargi',
    landmark: 'Jewargi, Kalaburagi District, Karnataka',
    lat: 17.0139,
    lng: 76.7732,
  },
  {
    id: 'addr-home',
    label: 'Other',
    line1: 'Flat 402, Palm Grove Residency, 12th Main Indiranagar',
    landmark: 'Near Metro Station, Bengaluru',
    lat: 12.9784,
    lng: 77.6408,
  },
  {
    id: 'addr-work',
    label: 'Work',
    line1: '3rd Floor, Horizon Tech Park, Outer Ring Road',
    landmark: 'Bellandur, Bengaluru',
    lat: 12.925,
    lng: 77.6762,
  },
];

export const RESTAURANTS: Restaurant[] = [
  {
    "id": "behrouz-royal-biryani",
    "name": "Behrouz Royal Biryani",
    "cuisines": [
      "Biryani",
      "Mughlai",
      "Kebabs"
    ],
    "primaryCategory": "Biryani",
    "rating": 4.6,
    "ratingCountText": "12.4K",
    "deliveryMins": 26,
    "distanceKm": 1.8,
    "priceForOne": 350,
    "area": "Indiranagar",
    "pureVeg": false,
    "offerHeadline": "FLAT ₹100 OFF",
    "offerSubtext": "above ₹299 · Use ZOVI100",
    "image": "/src/assets/images/dish_hyderabadi_biryani_1796887524973.jpg",
    "diningDiscount": "20% OFF on Total Bill",
    "diningHighlights": [
      "Royal Mughlai Ambience",
      "Live Handi Counter",
      "Family Seating"
    ],
    "menu": [
      {
        "id": "brb-1",
        "restaurantId": "behrouz-royal-biryani",
        "name": "Subz-E-Zafran Dum Biryani",
        "description": "Long-grain saffron basmati layered with spiced paneer, caramelized onions, and mint raita.",
        "price": 329,
        "vegType": "veg",
        "category": "Recommended",
        "rating": 4.6,
        "ratingCount": 840,
        "isBestseller": true,
        "image": "/src/assets/images/dish_hyderabadi_biryani_1796887524973.jpg",
        "customizations": [
          {
            "id": "portion",
            "title": "Choose Portion",
            "required": true,
            "multiSelect": false,
            "options": [
              {
                "id": "regular",
                "label": "Regular (Serves 1)",
                "priceDelta": 0
              },
              {
                "id": "royal",
                "label": "Royal Handi (Serves 2)",
                "priceDelta": 220
              }
            ]
          },
          {
            "id": "addons",
            "title": "Accompaniments",
            "required": false,
            "multiSelect": true,
            "options": [
              {
                "id": "raita",
                "label": "Extra Mint Raita",
                "priceDelta": 35
              },
              {
                "id": "gulab",
                "label": "Warm Gulab Jamun (2 pcs)",
                "priceDelta": 69
              }
            ]
          }
        ]
      },
      {
        "id": "brb-2",
        "restaurantId": "behrouz-royal-biryani",
        "name": "Murgh Makhani Dum Biryani",
        "description": "Char-grilled boneless chicken simmered in rich makhani gravy and sealed with aged basmati.",
        "price": 389,
        "vegType": "non-veg",
        "category": "Recommended",
        "rating": 4.8,
        "ratingCount": 1920,
        "isBestseller": true,
        "image": "/src/assets/images/dish_hyderabadi_biryani_1796887524973.jpg",
        "customizations": [
          {
            "id": "portion",
            "title": "Choose Portion",
            "required": true,
            "multiSelect": false,
            "options": [
              {
                "id": "regular",
                "label": "Regular (Serves 1)",
                "priceDelta": 0
              },
              {
                "id": "royal",
                "label": "Royal Handi (Serves 2)",
                "priceDelta": 250
              }
            ]
          }
        ]
      },
      {
        "id": "brb-3",
        "restaurantId": "behrouz-royal-biryani",
        "name": "Nizami Hyderabadi Chicken Biryani",
        "description": "Traditional kacchi dum style spiced chicken biryani served with mirchi ka salan and raita.",
        "price": 369,
        "vegType": "non-veg",
        "category": "Royal Biryanis",
        "rating": 4.7,
        "ratingCount": 1410
      },
      {
        "id": "brb-4",
        "restaurantId": "behrouz-royal-biryani",
        "name": "Galouti Paneer Tikka Kebab",
        "description": "Melt-in-mouth spiced paneer medallions seared with saffron ghee and mint chutney.",
        "price": 249,
        "vegType": "veg",
        "category": "Kebabs & Starters",
        "rating": 4.5,
        "ratingCount": 412
      },
      {
        "id": "brb-5",
        "restaurantId": "behrouz-royal-biryani",
        "name": "Murgh Seekh Kebab Platter",
        "description": "Smoky minced chicken skewers cooked in a clay tandoor with charred onion rings.",
        "price": 279,
        "vegType": "non-veg",
        "category": "Kebabs & Starters",
        "rating": 4.6,
        "ratingCount": 530
      },
      {
        "id": "brb-6",
        "restaurantId": "behrouz-royal-biryani",
        "name": "Shahi Kesar Phirni",
        "description": "Chilled slow-cooked rice pudding infused with Kashmiri saffron and crushed pistachios.",
        "price": 119,
        "vegType": "veg",
        "category": "Desserts",
        "rating": 4.7,
        "ratingCount": 390
      }
    ],
    "isOpen": true
  },
  {
    "id": "daryaganj-butter-chicken",
    "name": "Daryaganj Heritage Kitchen",
    "cuisines": [
      "North Indian",
      "Tandoor",
      "Mughlai"
    ],
    "primaryCategory": "North Indian",
    "rating": 4.7,
    "ratingCountText": "9.8K",
    "deliveryMins": 30,
    "distanceKm": 2.4,
    "priceForOne": 400,
    "area": "100 Feet Road",
    "pureVeg": false,
    "offerHeadline": "20% OFF",
    "offerSubtext": "up to ₹80 · Use TRYNEW",
    "image": "/src/assets/images/dish_butter_chicken_naan_1796887522461.jpg",
    "diningDiscount": "25% OFF via ZOvi Dining",
    "diningHighlights": [
      "Signature Copper Tableware",
      "Valet Parking",
      "Craft Mocktails"
    ],
    "menu": [
      {
        "id": "dhk-1",
        "restaurantId": "daryaganj-butter-chicken",
        "name": "Original 1947 Butter Chicken",
        "description": "Tandoori chicken tikka folded into silky tomato-fenugreek butter gravy with fresh cream.",
        "price": 425,
        "vegType": "non-veg",
        "category": "Recommended",
        "rating": 4.8,
        "ratingCount": 2340,
        "isBestseller": true,
        "image": "/src/assets/images/dish_butter_chicken_naan_1796887522461.jpg",
        "customizations": [
          {
            "id": "addons",
            "title": "Pair With Breads",
            "required": false,
            "multiSelect": true,
            "options": [
              {
                "id": "naan",
                "label": "Add 2 Garlic Butter Naan",
                "priceDelta": 130
              },
              {
                "id": "rice",
                "label": "Add Jeera Basmati Rice",
                "priceDelta": 149
              }
            ]
          }
        ]
      },
      {
        "id": "dhk-2",
        "restaurantId": "daryaganj-butter-chicken",
        "name": "Dal Daryaganj (24-Hour Simmered)",
        "description": "Whole black urad lentils slow-cooked overnight over charcoal with white butter and cream.",
        "price": 339,
        "vegType": "veg",
        "category": "Recommended",
        "rating": 4.8,
        "ratingCount": 1650,
        "isBestseller": true
      },
      {
        "id": "dhk-3",
        "restaurantId": "daryaganj-butter-chicken",
        "name": "Paneer Lababdar",
        "description": "Cottage cheese cubes in rich onion-tomato cashew gravy finished with roasted kasuri methi.",
        "price": 349,
        "vegType": "veg",
        "category": "Curries",
        "rating": 4.6,
        "ratingCount": 720
      },
      {
        "id": "dhk-4",
        "restaurantId": "daryaganj-butter-chicken",
        "name": "Garlic Butter Naan (2 pcs)",
        "description": "Crisp clay-oven flatbread brushed with roasted garlic butter and fresh coriander.",
        "price": 139,
        "vegType": "veg",
        "category": "Tandoor Breads",
        "rating": 4.7,
        "ratingCount": 1190
      },
      {
        "id": "dhk-5",
        "restaurantId": "daryaganj-butter-chicken",
        "name": "Tandoori Laccha Paratha",
        "description": "Multi-layered flaky whole wheat flatbread baked crisp in charcoal tandoor.",
        "price": 79,
        "vegType": "veg",
        "category": "Tandoor Breads",
        "rating": 4.5,
        "ratingCount": 410
      },
      {
        "id": "dhk-6",
        "restaurantId": "daryaganj-butter-chicken",
        "name": "Punjabi Masala Chaas",
        "description": "Chilled spiced buttermilk tempered with roasted cumin and fresh mint leaves.",
        "price": 89,
        "vegType": "veg",
        "category": "Beverages",
        "rating": 4.6,
        "ratingCount": 280
      }
    ],
    "isOpen": true
  },
  {
    "id": "pizzeria-da-napoli",
    "name": "Pizzeria Da Napoli",
    "cuisines": [
      "Pizza",
      "Italian",
      "Wood-Fired"
    ],
    "primaryCategory": "Pizza",
    "rating": 4.5,
    "ratingCountText": "6.2K",
    "deliveryMins": 24,
    "distanceKm": 1.4,
    "priceForOne": 380,
    "area": "Koramangala 4th Block",
    "pureVeg": false,
    "offerHeadline": "FREE DELIVERY",
    "offerSubtext": "on orders above ₹149",
    "image": "/src/assets/images/dish_woodfired_pizza_1796887523609.jpg",
    "diningDiscount": "15% OFF on Wood-Fired Pizzas",
    "diningHighlights": [
      "Open Brick Oven",
      "Outdoor Patio",
      "Sourdough Crust"
    ],
    "menu": [
      {
        "id": "pdn-1",
        "restaurantId": "pizzeria-da-napoli",
        "name": "Classic Margherita Buffala",
        "description": "48-hour fermented sourdough crust, San Marzano tomato sauce, fior di latte mozzarella, basil.",
        "price": 399,
        "vegType": "veg",
        "category": "Recommended",
        "rating": 4.7,
        "ratingCount": 1120,
        "isBestseller": true,
        "image": "/src/assets/images/dish_woodfired_pizza_1796887523609.jpg",
        "customizations": [
          {
            "id": "size",
            "title": "Select Crust Size",
            "required": true,
            "multiSelect": false,
            "options": [
              {
                "id": "10inch",
                "label": "10\" Classic Personal",
                "priceDelta": 0
              },
              {
                "id": "12inch",
                "label": "12\" Sharing Large",
                "priceDelta": 160
              }
            ]
          },
          {
            "id": "toppings",
            "title": "Extra Toppings",
            "required": false,
            "multiSelect": true,
            "options": [
              {
                "id": "burrata",
                "label": "Fresh Creamy Burrata",
                "priceDelta": 110
              },
              {
                "id": "jalapeno",
                "label": "Pickled Jalapenos & Olives",
                "priceDelta": 55
              }
            ]
          }
        ]
      },
      {
        "id": "pdn-2",
        "restaurantId": "pizzeria-da-napoli",
        "name": "Smoked Pepperoni & Hot Honey",
        "description": "Crispy cupped pepperoni, aged provolone, chili-infused wildflower honey drizzle.",
        "price": 499,
        "vegType": "non-veg",
        "category": "Recommended",
        "rating": 4.8,
        "ratingCount": 890,
        "isBestseller": true
      },
      {
        "id": "pdn-3",
        "restaurantId": "pizzeria-da-napoli",
        "name": "Truffle Mushroom Bianca",
        "description": "Roasted portobello and cremini mushrooms, garlic ricotta cream, truffle oil, parmesan.",
        "price": 459,
        "vegType": "veg",
        "category": "Wood-Fired Pizzas",
        "rating": 4.5,
        "ratingCount": 340
      },
      {
        "id": "pdn-4",
        "restaurantId": "pizzeria-da-napoli",
        "name": "Cheesy Garlic Dough Balls",
        "description": "8 freshly baked sourdough knots tossed in herb garlic butter with marinara dip.",
        "price": 199,
        "vegType": "veg",
        "category": "Sides",
        "rating": 4.6,
        "ratingCount": 670
      },
      {
        "id": "pdn-5",
        "restaurantId": "pizzeria-da-napoli",
        "name": "Classic Espresso Tiramisu",
        "description": "Mascarpone cream layered with espresso-soaked savoiardi biscuits and Dutch cocoa.",
        "price": 229,
        "vegType": "veg",
        "category": "Desserts",
        "rating": 4.7,
        "ratingCount": 410
      }
    ],
    "isOpen": true
  },
  {
    "id": "smash-and-stack",
    "name": "Smash & Stack Burgers",
    "cuisines": [
      "Burgers",
      "American",
      "Fast Food"
    ],
    "primaryCategory": "Burgers",
    "rating": 4.4,
    "ratingCountText": "5.1K",
    "deliveryMins": 19,
    "distanceKm": 1.1,
    "priceForOne": 260,
    "area": "HSR Layout",
    "pureVeg": false,
    "offerHeadline": "FLAT ₹100 OFF",
    "offerSubtext": "above ₹299 · Express 19m",
    "image": "/src/assets/images/dish_smash_burger_fries_1796887524273.jpg",
    "diningDiscount": "10% OFF + Free Fries on Dine-In",
    "diningHighlights": [
      "Late Night Open till 2 AM",
      "Craft Sodas",
      "Arcade Booths"
    ],
    "menu": [
      {
        "id": "ssb-1",
        "restaurantId": "smash-and-stack",
        "name": "Double Cheddar Smash Burger",
        "description": "Two crispy lace-edged patties, double aged cheddar, caramelized onions, house sauce in brioche.",
        "price": 289,
        "vegType": "non-veg",
        "category": "Recommended",
        "rating": 4.6,
        "ratingCount": 980,
        "isBestseller": true,
        "image": "/src/assets/images/dish_smash_burger_fries_1796887524273.jpg",
        "customizations": [
          {
            "id": "combo",
            "title": "Make It A Meal",
            "required": false,
            "multiSelect": true,
            "options": [
              {
                "id": "fries",
                "label": "Add Peri-Peri Shoestring Fries",
                "priceDelta": 99
              },
              {
                "id": "cheese",
                "label": "Extra Cheddar Slice",
                "priceDelta": 40
              },
              {
                "id": "shake",
                "label": "Belgian Chocolate Thickshake",
                "priceDelta": 139
              }
            ]
          }
        ]
      },
      {
        "id": "ssb-2",
        "restaurantId": "smash-and-stack",
        "name": "Crispy Truffle Paneer Burger",
        "description": "Panko-crusted herb paneer steak, truffle aioli, pickled gherkins, iceberg lettuce.",
        "price": 249,
        "vegType": "veg",
        "category": "Recommended",
        "rating": 4.5,
        "ratingCount": 640,
        "isBestseller": true
      },
      {
        "id": "ssb-3",
        "restaurantId": "smash-and-stack",
        "name": "Nashville Hot Chicken Burger",
        "description": "Buttermilk fried chicken thigh glazed in smoky cayenne oil with cooling dill slaw.",
        "price": 279,
        "vegType": "non-veg",
        "category": "Burgers",
        "rating": 4.6,
        "ratingCount": 520
      },
      {
        "id": "ssb-4",
        "restaurantId": "smash-and-stack",
        "name": "Loaded Animal-Style Fries",
        "description": "Crispy skin-on fries topped with warm cheese fondue, grilled onions, and signature sauce.",
        "price": 179,
        "vegType": "veg",
        "category": "Sides",
        "rating": 4.5,
        "ratingCount": 430
      },
      {
        "id": "ssb-5",
        "restaurantId": "smash-and-stack",
        "name": "Salted Caramel Cold Brew Shake",
        "description": "Velvety vanilla bean gelato spun with cold brew espresso and sea salt caramel.",
        "price": 169,
        "vegType": "veg",
        "category": "Beverages",
        "rating": 4.4,
        "ratingCount": 215
      }
    ],
    "isOpen": true
  },
  {
    "id": "carnatic-udupi-express",
    "name": "Carnatic Udupi Express",
    "cuisines": [
      "South Indian",
      "Dosa",
      "Filter Coffee"
    ],
    "primaryCategory": "South Indian",
    "rating": 4.8,
    "ratingCountText": "18.2K",
    "deliveryMins": 17,
    "distanceKm": 0.9,
    "priceForOne": 180,
    "area": "Indiranagar 100ft",
    "pureVeg": true,
    "offerHeadline": "20% OFF",
    "offerSubtext": "Pure Veg · Express 17m",
    "image": "/src/assets/images/dish_masala_dosa_platter_1796887524245.jpg",
    "diningDiscount": "15% OFF Morning Breakfast",
    "diningHighlights": [
      "100% Pure Vegetarian",
      "Fresh Banana Leaf Service",
      "Brass Filter Coffee"
    ],
    "menu": [
      {
        "id": "cue-1",
        "restaurantId": "carnatic-udupi-express",
        "name": "Ghee Roast Masala Dosa",
        "description": "Golden crisp fermented rice crepe roasted in pure cow ghee with spiced potato palya & 3 chutneys.",
        "price": 149,
        "vegType": "veg",
        "category": "Recommended",
        "rating": 4.9,
        "ratingCount": 3420,
        "isBestseller": true,
        "image": "/src/assets/images/dish_masala_dosa_platter_1796887524245.jpg"
      },
      {
        "id": "cue-2",
        "restaurantId": "carnatic-udupi-express",
        "name": "Thatte Idli & Medu Vada Combo",
        "description": "Two pillowy plate idlis and one crispy lentil vada drenched in hot Udupi sambar and podi.",
        "price": 135,
        "vegType": "veg",
        "category": "Recommended",
        "rating": 4.8,
        "ratingCount": 2100,
        "isBestseller": true
      },
      {
        "id": "cue-3",
        "restaurantId": "carnatic-udupi-express",
        "name": "Mysore Butter Masala Dosa",
        "description": "Spread with fiery red garlic chutney and creamy butter, folded over potato filling.",
        "price": 165,
        "vegType": "veg",
        "category": "Dosas",
        "rating": 4.7,
        "ratingCount": 980
      },
      {
        "id": "cue-4",
        "restaurantId": "carnatic-udupi-express",
        "name": "Mini Bisi Bele Bath",
        "description": "Traditional Karnataka spiced lentil-rice hotpot topped with roasted cashews and boondi.",
        "price": 145,
        "vegType": "veg",
        "category": "Rice & Meals",
        "rating": 4.6,
        "ratingCount": 540
      },
      {
        "id": "cue-5",
        "restaurantId": "carnatic-udupi-express",
        "name": "Chikmagalur Filter Coffee Flask",
        "description": "Freshly brewed 80:20 coffee-chicory decoction whisked with frothy farm milk (Serves 2).",
        "price": 110,
        "vegType": "veg",
        "category": "Beverages",
        "rating": 4.9,
        "ratingCount": 1580
      }
    ],
    "isOpen": true
  },
  {
    "id": "haldirams-mithai-sweets",
    "name": "Haldiram's Mithai & Sweets",
    "cuisines": [
      "Desserts",
      "Mithai",
      "Street Food"
    ],
    "primaryCategory": "Desserts",
    "rating": 4.6,
    "ratingCountText": "14.1K",
    "deliveryMins": 18,
    "distanceKm": 1.2,
    "priceForOne": 160,
    "area": "MG Road",
    "pureVeg": true,
    "offerHeadline": "FREE DELIVERY",
    "offerSubtext": "Pure Veg · Freshly Packed",
    "image": "/src/assets/images/dish_gulab_jamun_dessert_1796887526056.jpg",
    "diningDiscount": "10% OFF Festive Gift Boxes",
    "diningHighlights": [
      "Pure Desi Ghee Mithai",
      "Live Chaat Counter",
      "Family Friendly"
    ],
    "menu": [
      {
        "id": "hms-1",
        "restaurantId": "haldirams-mithai-sweets",
        "name": "Hot Saffron Gulab Jamun (4 pcs)",
        "description": "Melt-in-mouth khoya dumplings soaked in warm cardamom saffron syrup with pistachios.",
        "price": 139,
        "vegType": "veg",
        "category": "Recommended",
        "rating": 4.8,
        "ratingCount": 2890,
        "isBestseller": true,
        "image": "/src/assets/images/dish_gulab_jamun_dessert_1796887526056.jpg"
      },
      {
        "id": "hms-2",
        "restaurantId": "haldirams-mithai-sweets",
        "name": "Kesar Rasmalai (2 pcs)",
        "description": "Soft cottage cheese discs steeped in chilled saffron-infused thickened milk and almonds.",
        "price": 149,
        "vegType": "veg",
        "category": "Recommended",
        "rating": 4.7,
        "ratingCount": 1740,
        "isBestseller": true
      },
      {
        "id": "hms-3",
        "restaurantId": "haldirams-mithai-sweets",
        "name": "Kaju Katli Gift Box (250g)",
        "description": "Classic diamond-cut roasted cashew fudge finished with edible silver leaf.",
        "price": 295,
        "vegType": "veg",
        "category": "Ghee Mithai",
        "rating": 4.7,
        "ratingCount": 910
      },
      {
        "id": "hms-4",
        "restaurantId": "haldirams-mithai-sweets",
        "name": "Raj Kachori Chaat",
        "description": "Crisp giant puri stuffed with sprouted lentils, yogurt, tamarind glaze, and crunchy sev.",
        "price": 159,
        "vegType": "veg",
        "category": "Street Chaat",
        "rating": 4.6,
        "ratingCount": 1320
      },
      {
        "id": "hms-5",
        "restaurantId": "haldirams-mithai-sweets",
        "name": "Punjabi Chole Bhature (2 pcs)",
        "description": "Fluffy golden bhaturas served with slow-spiced Amritsari chickpeas and pickled carrots.",
        "price": 189,
        "vegType": "veg",
        "category": "Street Chaat",
        "rating": 4.6,
        "ratingCount": 1640
      }
    ],
    "isOpen": true
  },
  {
    "id": "zovi-fresh-mart",
    "name": "ZOvi Fresh Mart",
    "storeType": "grocery",
    "cuisines": [
      "Fresh Vegetables",
      "Fresh Fruits",
      "Dairy & Bakery",
      "Staples & Oil",
      "Snacks & Drinks"
    ],
    "primaryCategory": "Groceries",
    "rating": 4.8,
    "ratingCountText": "1.2K",
    "deliveryMins": 15,
    "distanceKm": 0.9,
    "priceForOne": 199,
    "area": "Jewargi Main Road",
    "pureVeg": false,
    "offerHeadline": "FRESH IN 15 MIN",
    "offerSubtext": "Farm Fresh · Daily Essentials",
    "image": "/src/assets/images/grocery_hero_1797762480540.jpg",
    "isOpen": true,
    "menu": [
      {
        "id": "groc-veg-tomato",
        "restaurantId": "zovi-fresh-mart",
        "name": "Hybrid Red Tomatoes",
        "description": "Firm, juicy red tomatoes hand-picked fresh every morning for daily curries and salads.",
        "price": 34,
        "mrp": 45,
        "unitLabel": "1 kg",
        "vegType": "veg",
        "category": "Fresh Vegetables",
        "rating": 4.7,
        "ratingCount": 420,
        "isBestseller": true,
        "image": "/src/assets/images/grocery_vegetables_1797762479704.jpg"
      },
      {
        "id": "groc-veg-onion",
        "restaurantId": "zovi-fresh-mart",
        "name": "Fresh Purple Onions",
        "description": "Crisp, pungent everyday cooking onions sorted clean and ready for tadka.",
        "price": 42,
        "mrp": 55,
        "unitLabel": "1 kg",
        "vegType": "veg",
        "category": "Fresh Vegetables",
        "rating": 4.6,
        "ratingCount": 390,
        "isBestseller": true,
        "image": "/src/assets/images/grocery_vegetables_1797762479704.jpg"
      },
      {
        "id": "groc-veg-potato",
        "restaurantId": "zovi-fresh-mart",
        "name": "Fresh Farm Potatoes",
        "description": "All-purpose thin-skin potatoes great for sabzi, aloo fry, and parathas.",
        "price": 38,
        "mrp": 48,
        "unitLabel": "1 kg",
        "vegType": "veg",
        "category": "Fresh Vegetables",
        "rating": 4.6,
        "ratingCount": 310,
        "image": "/src/assets/images/grocery_vegetables_1797762479704.jpg"
      },
      {
        "id": "groc-veg-greens",
        "restaurantId": "zovi-fresh-mart",
        "name": "Spinach & Coriander Combo",
        "description": "Tender leafy palak and aromatic dhaniya bunches washed and neatly tied.",
        "price": 29,
        "mrp": 40,
        "unitLabel": "2 bunches",
        "vegType": "veg",
        "category": "Fresh Vegetables",
        "rating": 4.8,
        "ratingCount": 245,
        "image": "/src/assets/images/grocery_vegetables_1797762479704.jpg"
      },
      {
        "id": "groc-frt-banana",
        "restaurantId": "zovi-fresh-mart",
        "name": "Robusta Fresh Bananas",
        "description": "Naturally ripened sweet yellow bananas packed with instant energy.",
        "price": 36,
        "mrp": 45,
        "unitLabel": "6 pcs",
        "vegType": "veg",
        "category": "Fresh Fruits",
        "rating": 4.7,
        "ratingCount": 510,
        "isBestseller": true,
        "image": "/src/assets/images/grocery_fruits_1797762480022.jpg"
      },
      {
        "id": "groc-frt-apple",
        "restaurantId": "zovi-fresh-mart",
        "name": "Kashmiri Red Apples",
        "description": "Crunchy, naturally sweet red apples with bright orchard freshness.",
        "price": 165,
        "mrp": 199,
        "unitLabel": "1 kg",
        "vegType": "veg",
        "category": "Fresh Fruits",
        "rating": 4.8,
        "ratingCount": 280,
        "image": "/src/assets/images/grocery_fruits_1797762480022.jpg"
      },
      {
        "id": "groc-frt-pom",
        "restaurantId": "zovi-fresh-mart",
        "name": "Ruby Pomegranate (Anar)",
        "description": "Juicy deep-red pearls packed with antioxidants, hand-selected for sweetness.",
        "price": 98,
        "mrp": 120,
        "unitLabel": "500 g",
        "vegType": "veg",
        "category": "Fresh Fruits",
        "rating": 4.7,
        "ratingCount": 195,
        "image": "/src/assets/images/grocery_fruits_1797762480022.jpg"
      },
      {
        "id": "groc-frt-orange",
        "restaurantId": "zovi-fresh-mart",
        "name": "Nagpur Sweet Oranges",
        "description": "Tangy-sweet fresh citrus oranges ideal for juicing or snacking.",
        "price": 84,
        "mrp": 105,
        "unitLabel": "1 kg",
        "vegType": "veg",
        "category": "Fresh Fruits",
        "rating": 4.5,
        "ratingCount": 170,
        "image": "/src/assets/images/grocery_fruits_1797762480022.jpg"
      },
      {
        "id": "groc-dry-milk",
        "restaurantId": "zovi-fresh-mart",
        "name": "Full Cream Fresh Milk",
        "description": "Rich, pasteurised farm-fresh full cream milk delivered chilled to your door.",
        "price": 66,
        "mrp": 68,
        "unitLabel": "1 L",
        "vegType": "veg",
        "category": "Dairy & Bakery",
        "rating": 4.9,
        "ratingCount": 890,
        "isBestseller": true,
        "image": "/src/assets/images/grocery_dairy_1797762480539.jpg"
      },
      {
        "id": "groc-dry-paneer",
        "restaurantId": "zovi-fresh-mart",
        "name": "Soft Malai Paneer",
        "description": "Velvety fresh cottage cheese block perfect for paneer butter masala and tikkas.",
        "price": 89,
        "mrp": 105,
        "unitLabel": "200 g",
        "vegType": "veg",
        "category": "Dairy & Bakery",
        "rating": 4.8,
        "ratingCount": 620,
        "isBestseller": true,
        "image": "/src/assets/images/grocery_dairy_1797762480539.jpg"
      },
      {
        "id": "groc-dry-curd",
        "restaurantId": "zovi-fresh-mart",
        "name": "Thick Set Curd (Dahi)",
        "description": "Creamy homestyle curd cup great for raita, lassi, and everyday meals.",
        "price": 40,
        "mrp": 45,
        "unitLabel": "400 g",
        "vegType": "veg",
        "category": "Dairy & Bakery",
        "rating": 4.7,
        "ratingCount": 430,
        "image": "/src/assets/images/grocery_dairy_1797762480539.jpg"
      },
      {
        "id": "groc-dry-bread",
        "restaurantId": "zovi-fresh-mart",
        "name": "Whole Wheat Sliced Bread",
        "description": "Soft freshly baked brown bread loaf ideal for morning toast and sandwiches.",
        "price": 48,
        "mrp": 55,
        "unitLabel": "400 g",
        "vegType": "veg",
        "category": "Dairy & Bakery",
        "rating": 4.6,
        "ratingCount": 370,
        "image": "/src/assets/images/grocery_dairy_1797762480539.jpg"
      },
      {
        "id": "groc-dry-eggs",
        "restaurantId": "zovi-fresh-mart",
        "name": "Farm Fresh Brown Eggs",
        "description": "Clean protein-rich brown eggs packed securely in protective carton tray.",
        "price": 56,
        "mrp": 66,
        "unitLabel": "6 pcs",
        "vegType": "non-veg",
        "category": "Dairy & Bakery",
        "rating": 4.8,
        "ratingCount": 540,
        "image": "/src/assets/images/grocery_dairy_1797762480539.jpg"
      },
      {
        "id": "groc-dry-butter",
        "restaurantId": "zovi-fresh-mart",
        "name": "Classic Salted Butter",
        "description": "Creamy golden salted table butter for toast, parathas, and pav bhaji.",
        "price": 58,
        "mrp": 60,
        "unitLabel": "100 g",
        "vegType": "veg",
        "category": "Dairy & Bakery",
        "rating": 4.8,
        "ratingCount": 490,
        "image": "/src/assets/images/grocery_dairy_1797762480539.jpg"
      },
      {
        "id": "groc-stp-rice",
        "restaurantId": "zovi-fresh-mart",
        "name": "Aged Basmati Rice",
        "description": "Extra-long aromatic basmati grains that fluff cleanly for biryani and pulao.",
        "price": 124,
        "mrp": 150,
        "unitLabel": "1 kg",
        "vegType": "veg",
        "category": "Staples & Oil",
        "rating": 4.8,
        "ratingCount": 410,
        "isBestseller": true,
        "image": "/src/assets/images/grocery_staples_1797762479953.jpg"
      },
      {
        "id": "groc-stp-atta",
        "restaurantId": "zovi-fresh-mart",
        "name": "Chakki Fresh Wheat Atta",
        "description": "Stone-ground whole wheat flour for soft, puffy chapatis and rotis.",
        "price": 239,
        "mrp": 275,
        "unitLabel": "5 kg",
        "vegType": "veg",
        "category": "Staples & Oil",
        "rating": 4.8,
        "ratingCount": 520,
        "image": "/src/assets/images/grocery_staples_1797762479953.jpg"
      },
      {
        "id": "groc-stp-dal",
        "restaurantId": "zovi-fresh-mart",
        "name": "Unpolished Toor Dal",
        "description": "High-protein farm-sourced yellow pigeon peas with authentic homestyle aroma.",
        "price": 158,
        "mrp": 185,
        "unitLabel": "1 kg",
        "vegType": "veg",
        "category": "Staples & Oil",
        "rating": 4.7,
        "ratingCount": 295,
        "image": "/src/assets/images/grocery_staples_1797762479953.jpg"
      },
      {
        "id": "groc-stp-oil",
        "restaurantId": "zovi-fresh-mart",
        "name": "Refined Sunflower Oil",
        "description": "Light, clear everyday cooking oil enriched with vitamins for healthy meals.",
        "price": 135,
        "mrp": 160,
        "unitLabel": "1 L",
        "vegType": "veg",
        "category": "Staples & Oil",
        "rating": 4.7,
        "ratingCount": 360,
        "image": "/src/assets/images/grocery_staples_1797762479953.jpg"
      },
      {
        "id": "groc-snk-chips",
        "restaurantId": "zovi-fresh-mart",
        "name": "Classic Salted Potato Chips",
        "description": "Thin golden ridged potato crisps lightly seasoned with sea salt.",
        "price": 20,
        "mrp": 25,
        "unitLabel": "90 g",
        "vegType": "veg",
        "category": "Snacks & Drinks",
        "rating": 4.6,
        "ratingCount": 460,
        "image": "/src/assets/images/grocery_snacks_1797762479586.jpg"
      },
      {
        "id": "groc-snk-nuts",
        "restaurantId": "zovi-fresh-mart",
        "name": "Roasted Almonds & Cashews",
        "description": "Crunchy lightly roasted dry fruit mix packed airtight for daily snacking.",
        "price": 215,
        "mrp": 265,
        "unitLabel": "200 g",
        "vegType": "veg",
        "category": "Snacks & Drinks",
        "rating": 4.8,
        "ratingCount": 270,
        "image": "/src/assets/images/grocery_snacks_1797762479586.jpg"
      },
      {
        "id": "groc-snk-chai",
        "restaurantId": "zovi-fresh-mart",
        "name": "Assam Masala Chai Pack",
        "description": "Strong aromatic CTC leaf tea blended with ginger, cardamom, and cloves.",
        "price": 145,
        "mrp": 165,
        "unitLabel": "250 g",
        "vegType": "veg",
        "category": "Snacks & Drinks",
        "rating": 4.9,
        "ratingCount": 380,
        "isBestseller": true,
        "image": "/src/assets/images/grocery_snacks_1797762479586.jpg"
      },
      {
        "id": "groc-snk-juice",
        "restaurantId": "zovi-fresh-mart",
        "name": "Chilled Alphonso Mango Drink",
        "description": "Thick, refreshing ripe mango beverage ready to serve chilled.",
        "price": 95,
        "mrp": 115,
        "unitLabel": "1 L",
        "vegType": "veg",
        "category": "Snacks & Drinks",
        "rating": 4.7,
        "ratingCount": 315,
        "image": "/src/assets/images/grocery_snacks_1797762479586.jpg"
      }
    ]
  }
];
