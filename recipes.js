/* Cookbook recipes, copied from the Meal Planning artifact.
   Each row is [ingredient, amount, calories, protein]. total is [calories, protein].
   Edit this file to change or add recipes; the app picks the change up the next time it opens online. */
window.RECIPES = [
  { id: "breakfast", title: "Breakfast", note: "Target: about 400 calories and 25g protein per breakfast.", recipes: [
    { name: "Rx Bars", total: ["400", "24g"], rows: [
      ["Rx Bar", "2 bars", "400", "24g"]
    ] },
    { name: "Breakfast Burrito", total: ["400", "27g"], rows: [
      ["Butter", "1/4 tbsp (about 4g)", "25", "0g"],
      ["Large eggs", "3 eggs", "215", "19g"],
      ["Tortilla (100-cal)", "1 tortilla", "100", "4g"],
      ["Shredded cheddar", "15g", "60", "4g"]
    ] },
    { name: "Greek Yogurt Bowl", total: ["395", "26g"], rows: [
      ["Full-fat plain Greek yogurt", "215g", "240", "23g"],
      ["Blueberries", "75g", "45", "1g"],
      ["Granola", "25g", "110", "2g"]
    ] },
    { name: "Egg and Cheese English Muffin", total: ["320", "21g"], rows: [
      ["Large eggs", "1.5 eggs", "110", "10g"],
      ["Whole-wheat English muffin", "1 muffin", "130", "6g"],
      ["Cheddar cheese", "1 slice", "80", "5g"]
    ] },
    { name: "Overnight Oats", total: ["388", "35g"], rows: [
      ["Rolled oats (dry)", "40g", "150", "5g"],
      ["Whey protein powder", "30g (1 scoop)", "120", "24g"],
      ["Chia seeds", "10g", "49", "2g"],
      ["2% milk", "140g", "69", "4g"]
    ] },
    { name: "Hard-Boiled Eggs and String Cheese", total: ["395", "31g"], rows: [
      ["Hard-boiled large eggs", "3 eggs", "215", "19g"],
      ["Whole-grain toast", "1 slice", "100", "5g"],
      ["String cheese", "1 stick (28g)", "80", "7g"]
    ] },
    { name: "Masala Oats", total: ["420", "20g"], rows: [
      ["Oil or ghee", "5g", "40", "0g"],
      ["Cumin seeds", "", "", ""],
      ["Onion and tomato, chopped", "90g (40g onion, 50g tomato)", "25", "1g"],
      ["Turmeric, red chili powder, garam masala, salt", "", "", ""],
      ["Frozen peas and carrots", "60g", "45", "3g"],
      ["Water", "250g", "0", "0g"],
      ["Rolled oats (dry)", "40g", "150", "5g"],
      ["Paneer, cubed", "60g", "160", "11g"],
      ["Fresh cilantro (to finish)", "", "", ""]
    ] },
  ] },
  { id: "lunch", title: "Lunch", note: "", recipes: [
    { name: "Moong Dal with Roti", total: ["390", "20g"], rows: [
      ["Olive oil (for tadka)", "5g", "44", "0g"],
      ["Cumin and fenugreek seeds", "", "", ""],
      ["Onion and tomato, chopped", "40g", "10", "0g"],
      ["Chili powder", "", "", ""],
      ["Moong dal (split yellow, raw/dry)", "65g", "226", "16g"],
      ["Water", "", "0", "0g"],
      ["Fresh cilantro (to finish)", "", "", ""],
      ["Whole-wheat roti", "1 roti (40g)", "110", "4g"]
    ] },
    { name: "Arugula & Chicken Salad", total: ["395", "34g"], rows: [
      ["Arugula", "39g", "10", "1g"],
      ["Shredded rotisserie chicken (cooked)", "100g", "170", "25g"],
      ["Pumpkin seeds", "12g", "67", "4g"],
      ["Shaved parmesan", "10g", "43", "4g"],
      ["Olive oil", "10g", "88", "0g"],
      ["Dark balsamic vinegar", "15g", "17", "0g"]
    ] },
    { name: "Egg Salad Sandwich", total: ["404", "24g"], rows: [
      ["Hard-boiled large eggs", "2 eggs", "145", "13g"],
      ["Nonfat plain Greek yogurt", "30g", "18", "3g"],
      ["Mayonnaise", "8g", "55", "0g"],
      ["Mustard", "5g", "3", "0g"],
      ["Whole-grain bread", "2 slices", "180", "8g"],
      ["Spinach", "15g", "3", "0g"]
    ] },
    { name: "Cowboy Caviar Bowl", total: ["411", "30g"], rows: [
      ["Black beans", "80g", "105", "7g"],
      ["Black-eyed peas", "60g", "80", "5g"],
      ["Corn", "30g", "26", "1g"],
      ["Bell pepper, red onion, and tomato, diced", "100g", "25", "1g"],
      ["Avocado", "30g", "48", "1g"],
      ["Olive oil", "5g", "44", "0g"],
      ["Lime juice", "", "", ""],
      ["Cilantro", "", "", ""],
      ["Shredded cooked chicken breast", "50g", "83", "15g"]
    ] },
    { name: "Turkey and Hummus Sandwich", total: ["377", "29g"], rows: [
      ["Whole-grain bread", "2 slices", "180", "8g"],
      ["Sliced turkey breast", "85g", "90", "16g"],
      ["Hummus", "60g", "100", "4g"],
      ["Spinach", "30g", "7", "1g"]
    ] },
    { name: "Edamame and Tofu Sesame Bowl", total: ["405", "26g"], rows: [
      ["Microwave rice", "80g", "104", "2g"],
      ["Firm tofu", "100g", "120", "13g"],
      ["Shelled edamame (microwaved)", "100g", "121", "11g"],
      ["Carrot, shredded", "40g", "16", "0g"],
      ["Sesame oil", "5g", "44", "0g"],
      ["Soy sauce", "", "", ""],
      ["Rice vinegar", "", "", ""]
    ] },
    { name: "White Bean and Chicken Salad", total: ["382", "28g"], rows: [
      ["Cannellini beans, drained", "120g", "108", "7g"],
      ["Shredded rotisserie chicken (cooked)", "60g", "100", "15g"],
      ["Cherry tomatoes", "100g", "18", "1g"],
      ["Arugula", "30g", "8", "1g"],
      ["Shaved parmesan", "10g", "43", "4g"],
      ["Olive oil", "10g", "88", "0g"],
      ["Dark balsamic vinegar", "15g", "17", "0g"]
    ] },
    { name: "Air-Fried Chicken and Hummus Sandwich", total: ["454", "42g"], rows: [
      ["Chicken breast, air-fried (about 120g raw)", "90g cooked", "150", "28g"],
      ["Whole-grain bread", "2 slices", "180", "8g"],
      ["Hummus", "70g", "117", "5g"],
      ["Spinach", "30g", "7", "1g"]
    ] },
  ] },
];
