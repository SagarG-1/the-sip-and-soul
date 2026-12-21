/* thé Sip & Soul: fallback menu. The live menu comes from the CRM (Supabase).
   This file is only used if assets/config.js is not filled in yet. */
window.SIPSOUL = {
  config: {
    name: "thé Sip & Soul",
    whatsapp: "91799530978",          // NOTE: 9 digit number supplied; Indian mobiles have 10 digits
    phoneDisplay: "799530978",
    email: "hello@thesipandsoul.com",
    area: "Seethamadhara", city: "Visakhapatnam",
    openHour: 10, closeHour: 21, timezone: "Asia/Kolkata"
  },
  addOns: [
    { id: "foam", name: "Salted Cream Cheese Foam", price: 50 },
    { id: "boba", name: "Extra Tapioca / Popping Boba", price: 45 },
    { id: "milk", name: "Oat or Almond Milk", price: 50 },
    { id: "shot", name: "Extra Espresso Shot", price: 50 }
  ],
  sweetness: ["Regular sweetness", "Less sugar", "Sugar free"],
  categories: [
    { id: "boba", name: "Boba teas", drink: true, image: "assets/filter-coffee-boba.jpg", blurb: "Chewy tapioca pearls in milk teas with an Indian heart.", items: [
      ["Filter Coffee Boba Tea", 219, "Traditional brew, tapioca pearls, sweet milk"],
      ["Biscoff Boba Tea", 269, "Cookie butter, spiced cream, chewy boba"],
      ["Thai Milk Boba Tea", 239, "Spiced Ceylon tea, condensed milk, pearls"],
      ["Ube Boba Tea", 249, "Purple yam, coconut milk, boba pearls"],
      ["Butterfly Pea Boba Tea", 229, "Floral blue infusion, vanilla cream, pearls"]] },
    { id: "matcha", name: "Matcha bar", drink: true, image: "assets/matcha-whisk.jpg", blurb: "Ceremonial grade matcha from Japan, whisked to order.", items: [
      ["Espresso Matcha Latte", 249, "Layered matcha with fresh espresso shot"],
      ["Strawberry Matcha Latte", 259, "Fresh strawberry purée, ceremonial matcha"],
      ["Mango Matcha Latte", 249, "Sweet mango coulis, whisked matcha, milk"],
      ["Brown Sugar Matcha Latte", 239, "Caramelized brown sugar syrup, matcha"],
      ["Rose Pistachio Matcha", 269, "Infused rose water, crushed pistachio dust"],
      ["Coconut Matcha", 249, "Refreshing coconut water, ceremonial matcha"],
      ["Ube Matcha Latte", 269, "Creamy purple yam layer, whisked matcha"],
      ["Hojicha Creamy Latte", 249, "Roasted Japanese green tea, velvety milk"]] },
    { id: "iced", name: "Iced teas", drink: true, image: "assets/hero-matcha-boba.jpg", blurb: "Bright, chilled brews with kokum, jamun and tulsi.", items: [
      ["Kokum Mint Cooler Tea", 159, "Tangy kokum, fresh mint, black tea"],
      ["Jamun Ginger Iced Tea", 169, "Wild jamun pulp, pressed ginger, iced tea"],
      ["Hibiscus Ginger Ale Tea", 179, "Tart hibiscus, spicy ginger ale, lemon"],
      ["Peach Rooibos Tea", 179, "Sweet peach nectar, herbal red rooibos"],
      ["Tulsi Mint Green Tea", 149, "Holy basil, cooling spearmint, green tea"],
      ["Butterfly Pea Citrus Tea", 169, "Blue butterfly pea flower, fresh citrus twist"]] },
    { id: "waters", name: "Infused cooling waters", drink: true, image: "assets/infused-waters.jpg", blurb: "Fruit, herbs and spice steeped in cold water. Light and clean.", items: [
      ["Cucumber Lemon Mint & Green Apple", 129, "Crisp, botanical & revitalizing"],
      ["Strawberry Basil", 139, "Muddled berries, fresh sweet basil"],
      ["Ruby Citrus", 139, "Blood orange, grapefruit, fresh mint"],
      ["Crimson Spices", 139, "Hibiscus, cinnamon, star anise infusion"]] },
    { id: "bites", name: "Toasts, sandwiches & bites", drink: false, image: "assets/toast-sandwich.jpg", blurb: "Vegetarian plates that travel well with your drink.", items: [
      ["Avocado Toast", 279, "Sourdough, smashed avocado, chili flakes, seeds"],
      ["Pesto Cheese Toast", 219, "House basil pesto, melted mozzarella, toasted seeds"],
      ["Caramelized Banana & Choc French Toast", 239, "Brioche, chocolate drizzle, bananas"],
      ["Creamy Pesto Paneer Sandwich", 249, "Grilled cottage cheese, herb pesto, focaccia"],
      ["Rainbow Veggies Sandwich", 199, "Crunchy garden vegetables, hummus spread"],
      ["Crispy Zucchini & Broccoli Cheese Bites", 219, "Golden baked bites, herb dip"],
      ["Oats Paneer Cutlet", 199, "Spiced oats and paneer patties, mint chutney"],
      ["House Yoghurt Dips", 69, "Whipped garlic and herb yoghurt, toasted crackers"]] }
  ]
};
