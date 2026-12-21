import json
import os
import psycopg
DSN = os.environ["DATABASE_URL"]
with open("../../data/fitza-demo-orders-500.json", encoding="utf-8") as f:
    order_data = json.load(f)

with psycopg.connect(DSN) as conn:
    for order in order_data["orders"]:
        order_id = conn.execute(
            "INSERT INTO orders (seed_order_key, ordered_at, status, receiver_name, phone, address, request_note, payment_method, party_size, delivery_fee, total_price) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING order_id",
            (order["seed_order_key"], order["ordered_at"], order["status"], order["receiver_name"], order["phone"], order["address"],
             order["request_note"], order["payment_method"], order["party_size"], order["delivery_fee"], order["total_price"])
        ).fetchone()[0]

        for item in order["items"]:
            order_item_id = conn.execute(
                "INSERT INTO order_items (order_id, variant_id, quantity, unit_price) VALUES (%s, %s, %s, %s) RETURNING order_item_id",
                (order_id, item["variant_id"], item["quantity"], item["unit_price"])
            ).fetchone()[0]

            for topping in item.get("toppings", []):
                conn.execute(
                    "INSERT INTO order_item_toppings (order_item_id, topping_id, quantity, unit_price) VALUES (%s, %s, %s, %s)",
                    (order_item_id, topping["topping_id"], topping["quantity"], topping["unit_price"])
                )
    print("orders 넣기 끝")
# with open("../../data/Pizza.json", encoding="utf-8") as f:
#     data = json.load(f)

# with psycopg.connect(DSN) as conn:
    # for pizza in data["items"]:
    #     for variants in pizza["variants"]:
    # for drink in data["drinks"]:
    #     variants_id = f"{drink["id"]}"
    #     conn.execute(
    #         "INSERT INTO menus (menu_id, name, brand, category) VALUES (%s, %s, %s, %s)",  # ← subcategory 뺌
    #         (drink["id"], drink["name"], "공통", drink["category"])
    #     )
    #     conn.execute(
    #         "INSERT INTO menu_variants (variant_id, menu_id, price, volume_ml, kcal, protein_g, saturated_fat_g, sodium_mg, sugar_g, carbs_g, fat_g) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",  # ← total_weight_g 대신 volume_ml
    #         (variants_id, drink["id"], drink["price"], drink["volume_ml"],
    #          drink["whole"]["kcal"], drink["whole"]["protein_g"], drink["whole"]["saturated_fat_g"],
    #          drink["whole"]["sodium_mg"], drink["whole"]["sugar_g"], drink["whole"]["carbs_g"], drink["whole"]["fat_g"])
    #     )
    #     conn.execute(
    #         "UPDATE menus SET default_variant_id = %s WHERE menu_id = %s",
    #         (variants_id, drink["id"])
    #     )
    # print("drinks 넣기 끝")
            # conn.execute(
            #     "INSERT INTO menu_variants (variant_id, menu_id, size, option, price, total_weight_g, kcal, protein_g, saturated_fat_g, sodium_mg, sugar_g, carbs_g, fat_g) VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)", (variants["id"], pizza["id"], variants["size"], variants["option"], variants["price"], variants["total_weight_g"], variants["whole"]["kcal"], variants["whole"]["protein_g"], variants["whole"]["saturated_fat_g"], variants["whole"]["sodium_mg"], variants["whole"]["sugar_g"], variants["whole"]["carbs_g"], variants["whole"]["fat_g"]))
        # conn.execute(
            # "INSERT INTO menus (menu_id, name, brand, category) VALUES(%s, %s, %s, %s)", (pizza["id"], pizza["name"], pizza["brand"], pizza["category"]))
        # conn.execute(
        #     "UPDATE menus SET default_variant_id = %s WHERE menu_id = %s", (pizza["default_variant_id"], pizza["id"])
        # )
    # for side in data["sides"]:
    #     variants_id = f"{side["id"]}"
    #     conn.execute(
    #         "INSERT INTO menu_variants (variant_id, menu_id, price, total_weight_g, kcal, protein_g, saturated_fat_g, sodium_mg, sugar_g, carbs_g, fat_g) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
    #         (variants_id, side["id"], side["price"], side["total_weight_g"],
    #          side["whole"]["kcal"], side["whole"]["protein_g"], side["whole"]["saturated_fat_g"],
    #          side["whole"]["sodium_mg"], side["whole"]["sugar_g"], side["whole"]["carbs_g"], side["whole"]["fat_g"])
    #     )
    #     conn.execute(
    #         "UPDATE menus SET default_variant_id = %s WHERE menu_id = %s",
    #         (variants_id, side["id"])
    #     )

    # res = data["sides"][0].keys()
    # print(res)
    # print("side 넣기 끝")
    # for topping in data["toppings"]:
    #     conn.execute(
    #         "INSERT INTO toppings (topping_id, name, price, weight_g, kcal, protein_g, saturated_fat_g, sodium_mg, sugar_g, carbs_g, fat_g, nutrition_estimated) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
    #         (topping["id"], topping["name"], topping["price"], topping["weight_g"],
    #          topping["per_addition"]["kcal"], topping["per_addition"]["protein_g"], topping["per_addition"]["saturated_fat_g"],
    #          topping["per_addition"]["sodium_mg"], topping["per_addition"]["sugar_g"], topping["per_addition"]["carbs_g"], topping["per_addition"]["fat_g"],
    #          True)
    #     )
    # print("toppings 넣기 끝")