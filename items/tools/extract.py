"""Builds src/data.json and img/items.png: every item in the game and every place the game code uses it.

    python tools/extract.py [--game "<Legends of Idleon folder>"] [--ru <IdleOn-Rusificator/translation>]

All data is read from the installed Steam game (N.js and lib/default.pak inside resources/app.asar;
the untouched app.asar.ru-backup wins when the Rusificator is installed). See docs/NOTES.md for where
each list lives in the code and how the page turns it into advice.
"""
import argparse, collections, json, os, re, sys

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "shared"))  # asar, pak, gamecode, items, quests
from gamecode import read_game, literal, Assets  # noqa: E402
import items as itemdefs  # noqa: E402
import quests as questlines  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CELL, COLS = 72, 32   # icons are 72x72 game PNGs (pixel art drawn at 2x); stored as is, never resampled
SKIP_TYPES = {"CARD"}          # cards live in the card book, never in storage
NOT_ITEMS = {"Blank", "COIN", "EXP", "XP", "Cash", "None", "none"}


def clean(s):
    return str(s).replace("_", " ").replace("|", " ").strip()


def num(v):
    try:
        f = float(v)
        return int(f) if f == int(f) else f
    except (TypeError, ValueError):
        return 0


def map_entries(njs, name):
    """CustomMaps `Ma.<name>=function(){var e=new l;return e.h.K=[...],e.h.K2=[...],...,e}` -> {K: value}."""
    m = re.search(r"\." + name + r"=function\(\)\{var e=new l;return ", njs)
    i, out = m.end(), {}
    while True:
        k = re.match(r"e\.h\.(\w+)=", njs[i:i + 200])
        if not k:
            break
        st = i + k.end()
        en = questlines.obj_end(njs, st)
        body = re.sub(r'("(?:[^"\\]|\\.)*")\.split\(("(?:[^"\\]|\\.)*")\)',
                      lambda mm: json.dumps(json.loads(mm.group(1)).split(json.loads(mm.group(2)))), njs[st:en])
        out[k.group(1)] = json.loads(body)
        i = en
        if njs[i] != ",":
            break
        i += 1
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--game", default=r"D:\Games\SteamLibrary\steamapps\common\Legends of Idleon")
    ap.add_argument("--ru", default=os.path.join(ROOT, "..", "..", "IdleOn-Rusificator", "translation"))
    a = ap.parse_args()

    njs, pakdata = read_game(a.game)
    L = lambda n: literal(njs, n)
    defs = itemdefs.parse(njs)

    ru = {}
    if os.path.isdir(a.ru):
        for f in ("lists.json", "code.json", "monsters.json", "npcs.json", "items.json", "item_desc.json", "dialogue.json", "quests.json"):
            p = os.path.join(a.ru, f)
            if os.path.exists(p):
                ru.update(json.load(open(p, encoding="utf-8")))
    else:
        print("no Russian dictionaries at", a.ru)
    rus = lambda k: clean(ru[k]) if k in ru else None

    uses = collections.defaultdict(lambda: collections.defaultdict(list))
    add = lambda item, kind, val: item not in NOT_ITEMS and item in defs and uses[item][kind].append(val)

    # --- anvil recipes: ItemToCraftNAME[tab][i] is made from ItemToCraftCostTYPE[tab][i] = [[item, qty], ...]
    names, costs, cexp = L("ItemToCraftNAME"), L("ItemToCraftCostTYPE"), L("ItemToCraftEXP")
    recipes = {}   # product -> [tab, index, smithing level needed, [[item, qty], ...]]
    for t, row in enumerate(names):
        for i, prod in enumerate(row):
            recipes.setdefault(prod, [t, i, num(cexp[t][i][0]), [[c[0], num(c[1])] for c in costs[t][i]]])
            for c in costs[t][i]:
                add(c[0], "anvil", [prod, num(c[1])])

    # --- alchemy: AlchemyDescription[0..3] = bubbles of the 4 cauldrons (cost items in columns 5..8),
    #     [4] = vials; AlchemyVialItems[i] is the item vial i eats (vial max level 13)
    alch = L("AlchemyDescription")
    bubbles = [[[r[0], rus(r[0])] for r in alch[c]] for c in range(4)]
    for c in range(4):
        for i, r in enumerate(alch[c]):
            for x in r[5:9]:
                if not str(x).startswith("Liquid"):
                    add(x, "bub", [c, i])
    vials = [[r[0], rus(r[0])] for r in alch[4]]
    for i, x in enumerate(L("AlchemyVialItems")):
        add(x, "vial", i)

    # --- stamps: the item's desc_line1 is the stamp row; field 5 = material eaten by material upgrades
    stamps = {}
    for k, d in defs.items():
        if d.get("typeGen") == "aStamp":
            f = str(d.get("desc_line1", "")).split(",")
            if len(f) > 11:
                stamps[k] = {"t": f[11]}
                if f[5] not in ("0", "Blank"):
                    add(f[5], "stamp", k)

    # --- refinery salts: RefineryInfo[i] = 6 cost items, 6 qtys, product
    for r in L("RefineryInfo"):
        for j in range(6):
            add(r[j], "ref", [r[12], num(r[6 + j])])
    # --- construction buildings (TowerInfo cols 4,5 = salt costs) and salt lick (SaltLicks[i] = item, text, base, ?, max lv)
    for r in L("TowerInfo"):
        for j in (4, 5):
            add(r[j], "tower", [r[0], rus(r[0])])
    salt = []
    for i, r in enumerate(L("SaltLicks")):
        salt.append([r[1], rus(r[1]), num(r[4])])
        add(r[0], "salt", i)
    # --- lab chips (cost pairs at 3/4, 5/6, 7/8) and jewels (5/6, name at 11)
    for r in L("ChipDesc"):
        for j in (3, 5, 7):
            add(r[j], "chip", [r[0], rus(r[0]), num(r[j + 1])])
    for r in L("JewelDesc"):
        for j in (5, 7, 9):
            add(r[j], "jewel", [r[11], rus(r[11]), num(r[j + 1])])
    # --- post office (the old delivery boxes)
    for grp in L("PostOfficePossibleOrders"):
        for r in grp:
            if isinstance(r, list) and r and isinstance(r[0], list):
                for x in r:
                    add(x[0], "po", 1)
            elif isinstance(r, list) and r:
                add(r[0], "po", 1)
    # --- town shops
    for i, row in enumerate(L("ShopNames")):
        for x in row:
            add(x, "shop", i)

    # --- equipment sets (permanently unlocked ones are listed in OptionsListAccount[379])
    sets = {}
    for k, v in map_entries(njs, "EquipmentSets").items():
        sets[k] = {"bonus": v[3][4], "bonusRu": rus(v[3][4]), "need": num(v[3][0])}
        for part in v[:3]:
            for x in part:
                add(x, "set", k)

    # --- quests: dialogue lines with QuestName; ItemTypeReq/ItemNumReq are the items handed in
    quests = {}
    for q in questlines.parse(njs):
        nm = q["QuestName"]
        txt = q["DialogueText"]
        short = txt.split("QUEST:", 1)[1] if "QUEST:" in txt else txt
        rtxt = ru.get(txt)
        rshort = (rtxt.split("КВЕСТ:", 1)[1] if rtxt and "КВЕСТ:" in rtxt else rtxt) if rtxt else None
        npc = re.sub(r"\d+$", "", nm)
        rec = quests.setdefault(nm, {"npc": npc, "npcRu": rus(npc), "t": clean(short), "tr": clean(rshort) if rshort else None,
                                     "req": [], "eat": bool(q.get("ConsumeItems"))})
        for it, n in zip(q.get("ItemTypeReq", []), q.get("ItemNumReq", [])):
            if [it, num(n)] not in rec["req"]:
                rec["req"].append([it, num(n)])
                add(it, "quest", nm)

    # --- monster drops: MonsterDrops[mob] = [[item, chance, qty, quest], ...]; "DropTableN" rows expand DropTables
    mobs = dict(re.findall(r'addNewMonster\("(\w+)",\{Name:"([^"]*)"', njs))
    tables = map_entries(njs, "DropTables")
    drops = map_entries(njs, "MonsterDrops")

    def expand(rows, mult, seen):
        for r in rows:
            it, ch = r[0], num(r[1]) * mult
            if it in tables and it not in seen:
                yield from expand(tables[it], ch, seen | {it})
            else:
                yield it, ch
    dropsrc = collections.defaultdict(dict)
    for mob, rows in drops.items():
        mname = mobs.get(mob, mob)
        for it, ch in expand(rows, 1, set()):
            if it in defs and defs[it].get("Type") not in SKIP_TYPES and it not in NOT_ITEMS:
                if ch > dropsrc[it].get(mname, 0):
                    dropsrc[it][mname] = ch
    mobru = {m: rus(m) for d in dropsrc.values() for m in d if rus(m)}

    # --- other code references: every "ItemId" string in N.js outside the item definitions, the drop tables and the
    #     lists above. Items with none of those and none of the uses above are vendor trash (only sold / Slab).
    skip = []
    for fn in ("MonsterDrops", "DropTables", "SlabItemSort", "CardStuff", "CardsHideStats", "MapAFKtarget", "MapAFKtargetSide",
               "ItemNamesLANG", "MobNamesLANG", "SummonEnemies", "NonAFKmonsters", "PetStats", "CompanionDB", "TerritoryINF",
               "ItemToCraftNAME", "ItemToCraftCostTYPE", "AlchemyDescription", "AlchemyVialItems", "RefineryInfo", "TowerInfo",
               "SaltLicks", "ChipDesc", "JewelDesc", "PostOfficePossibleOrders", "ShopNames", "EquipmentSets", "PlayerCapacities",
               "SnowBossLimbs", "_customBlock_LANGUAGEfont"):
        m = re.search(r"\." + fn + r"=function\(\)\{", njs)
        if m:
            k = njs.find("=function(", m.end())
            skip.append((m.start(), k if k > 0 else m.end() + 10 ** 6))
    skip.sort()
    import bisect
    starts = [s for s, _ in skip]
    coderef = collections.Counter()
    for m in re.finditer(r'"([A-Za-z][A-Za-z0-9_]{1,40})"', njs):
        k = m.group(1)
        if k not in defs:
            continue
        p = m.start()
        j = bisect.bisect_right(starts, p) - 1
        if j >= 0 and skip[j][0] <= p < skip[j][1]:
            continue
        if njs[p - 12:p].endswith(("addNewItem(", "addNewEquip(", "addNewQuest(")) or njs[p - 18:p].endswith("addNewConsumable("):
            continue
        coderef[k] += 1

    # --- statues: StatueInfo[ID] = name, bonus text
    statues = [[r[0], r[1], rus(r[1])] for r in L("StatueInfo")]

    # --- icons
    assets = Assets(njs, pakdata)
    keep = [k for k, d in defs.items() if d.get("Type") not in SKIP_TYPES]
    order = sorted(k for k in keep if ("assets/data/%s.png" % k) in assets.ent)
    from PIL import Image
    atlas = Image.new("RGBA", (COLS * CELL, ((len(order) + COLS - 1) // COLS) * CELL))
    for n, k in enumerate(order):
        im = assets.image("assets/data/%s.png" % k)
        if max(im.size) > CELL:   # none today; an integer factor keeps the pixel grid
            k = -(-max(im.size) // CELL)
            im = im.resize((im.width // k, im.height // k), Image.NEAREST)
        atlas.paste(im, ((n % COLS) * CELL + (CELL - im.width) // 2, (n // COLS) * CELL + (CELL - im.height) // 2))
    atlas.save(os.path.join(ROOT, "img", "items.webp"), lossless=True, quality=100, method=6)  # ~3x smaller than PNG
    assets.image("assets/data/InvStorage1.png").save(os.path.join(ROOT, "img", "favicon.png"))
    pos = {k: n for n, k in enumerate(order)}

    # --- items
    out = {}
    stat_keys = ("Weapon_Power", "STR", "AGI", "WIS", "LUK", "Defence", "Speed", "Reach")
    for k in keep:
        d = defs[k]
        en = d.get("displayName", k)
        lines = [str(d.get("desc_line%d" % i)) for i in range(1, 9) if d.get("desc_line%d" % i) not in (None, "Filler")]
        rec = {"en": clean(en), "ty": d.get("Type", ""), "g": d.get("typeGen", ""), "id": num(d.get("ID")),
               "sp": num(d.get("sellPrice")), "lc": d.get("lvReqToCraft")}
        if rus(en):
            rec["ru"] = rus(en)
        if lines and d.get("typeGen") != "aStamp":
            key = "|".join(lines)
            rec["d"] = key
            if key in ru:
                rec["dr"] = ru[key]
        if d["kind"] == "Equip":
            st = {s: num(d.get(s)) for s in stat_keys if num(d.get(s))}
            rec["eq"] = {"lv": num(d.get("lvReqToEquip")), "cls": d.get("Class"), "st": st,
                         "uq": [[d.get("UQ%dtxt" % j), num(d.get("UQ%dval" % j))] for j in (1, 2) if d.get("UQ%dtxt" % j) not in (None, "0")]}
        if "Effect" in d:
            rec["fx"] = [d.get("Effect"), num(d.get("Amount")), num(d.get("Trigger")), num(d.get("Cooldown"))]
        if k in pos:
            rec["i"] = pos[k]
        if k in stamps:
            rec["st"] = stamps[k]["t"]
        if k in uses:
            rec["u"] = {kk: vv for kk, vv in uses[k].items()}
        if coderef[k]:
            rec["cx"] = coderef[k]
        if k in dropsrc:
            top = sorted(dropsrc[k].items(), key=lambda x: -x[1])
            rec["dr_from"] = [[m, round(c, 8)] for m, c in top[:8]]
            rec["dr_n"] = len(top)
        out[k] = rec

    build = None
    acf = os.path.join(a.game, "..", "..", "appmanifest_1476970.acf")
    if os.path.exists(acf):
        m = re.search(r'"buildid"\s+"(\d+)"', open(acf).read())
        build = m.group(1) if m else None
    data = {"build": build, "cell": CELL, "cols": COLS, "items": out, "quests": quests, "bubbles": bubbles, "vials": vials,
            "sets": sets, "statues": statues, "salt": salt, "mobRu": mobru, "anvil": names, "recipes": recipes,
            "bags": {r[2]: r[0] for grp in L("PlayerCapacities") for r in grp if isinstance(r, list) and len(r) > 2}}
    with open(os.path.join(ROOT, "src", "data.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    kinds = collections.Counter(kk for v in uses.values() for kk in v)
    print("items:", len(out), "| icons:", len(order), atlas.size, "| quests:", len(quests),
          "| droppable:", len(dropsrc), "| uses by kind:", dict(kinds))


if __name__ == "__main__":
    main()
