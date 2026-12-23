import json
import os

import psycopg

DSN = os.environ["DATABASE_URL"]
PATH = "../../data/Pizza.json"

# 1. Pizza.json 읽기
with open(PATH, encoding="utf-8") as f:
    data = json.load(f)

# 2. DB에서 상품 id와 사진 주소 가져오기 (읽기만 해요)
with psycopg.connect(DSN) as conn:
    rows = conn.execute("SELECT menu_id, image_url FROM menus").fetchall()

images = {}
for menu_id, image_url in rows:
    images[menu_id] = image_url

# 3. 피자, 사이드, 음료에 주소 넣기
for key in ["items", "sides", "drinks"]:
    for menu in data[key]:
        menu["image_url"] = images[menu["id"]]

# 4. 토핑에 주소 넣기
for topping in data["toppings"]:
    topping["image_url"] = "/images/toppings/" + topping["id"] + ".jpg"

# 5. 다시 저장하기
with open(PATH, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)

print("image_url 넣기 끝")