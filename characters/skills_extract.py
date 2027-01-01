"""Build numeric tables for character skill efficiency from the installed game."""
import argparse
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "shared"))
import gamecode
import items


def extract(src):
    def table(name):
        return gamecode.literal(src, name)

    types = table("EquiptypeGens")[1][:6]
    catalog = items.parse(src)
    toolGear = {k:dict(en=v["displayName"].replace("_"," ").replace("|"," "),lv=v["lvReqToEquip"],
              kind=v["typeGen"],slots=0,stats={a:v[a] for a in ["STR","AGI","WIS","LUK","Speed","Weapon_Power"] if v.get(a)},
              bonuses=[[v[q+"txt"],v[q+"val"]] for q in ["UQ1","UQ2"]])
              for k,v in catalog.items() if v.get("typeGen") in types}
    tools = {key: item["Weapon_Power"] for key, item in catalog.items()
             if item.get("typeGen") in types and item.get("Weapon_Power")}
    speeds = {k:v["Speed"] for k,v in catalog.items() if v.get("typeGen") in types}
    nodes = {}
    for key, name, kind, xp, defense in re.findall(
            r'addNewMonster\("([^"]+)",\{Name:"([^"]+)",AFKtype:"(MINING|CHOPPIN|CATCHING|SPELUNKING)".{0,240}?ExpGiven:([^,]+),ExpType:\d+,Defence:([^,]+)', src):
        nodes[key] = [kind, name.replace("_"," "), float(xp), float(defense)]
    assert len(nodes) > 50
    monsters = set(re.findall(r'addNewMonster\("([^"]+)",\{[^}]*?AFKtype:"FIGHTING"', src))
    targets = table("MapAFKtarget")
    names = table("MapName")
    side = table("MapAFKtargetSide")
    places = {key:i for i,row in enumerate(side) for key in [targets[i],*row] if key in nodes}
    places.update(Marble=120, Tree11=120, Bug11=120, Motherlode=216, MotherlodeTREE=216, Bug14=216)
    assert set(nodes)==set(places)
    actions = {}
    for j,(dest,_,key,_,_,xp,_) in enumerate(table("TrappingInfo")):
        places[key]=int(dest)
        actions[key]=["trapping",catalog[key]["displayName"].replace("_"," "),int(xp),j,0]
    worship=src.split("WorshipMapType=function()",1)[1].split(",e}",1)[0]
    for dest,index in re.findall(r"e\.h\[(\d+)\]=(\d+)",worship):
        j=int(index)
        key="Soul"+str(j+1)
        row=table("WorshipBASEinfos")[j]
        places[key]=int(dest)
        actions[key]=["worship",catalog[key]["displayName"].replace("_"," "),int(row[6]),j,int(row[8])]
    assert len(actions)==19
    charges={k:v["lvReqToCraft"] for k,v in catalog.items() if v.get("typeGen")=="aSkull"}
    period,_,bonus,_=table("TrapBoxInfo")[0][0]
    trap=[period,bonus,*[float(table("RANDOlist")[59][j]) for j in (4,7)]]
    portals = {}
    details = table("MapDetails")
    for i, transitions in enumerate(table("SceneTransitions")):
        for slot, (_, dest, *rest) in enumerate(transitions[1:]):
            if dest not in names or i>=len(details):
                continue
            to=names.index(dest)
            if to//50==i//50 and to!=i:
                portals.setdefault(to,[]).append([i,slot,details[i][0][slot] if slot<len(details[i][0]) else None])
    locks = src.split("MapMulticharReq=function()",1)[1].split(",e}",1)[0]
    multi = {int(k):int(v) for k,v in re.findall(r"e\.h\[(\d+)\]=(\d+)",locks)}
    assert multi[303]==5
    locations = {i:x.replace("_"," ") for i,x in enumerate(table("MapDispName")) if i in places.values()}
    maps = {i: int(row[0][0]) for i, row in enumerate(table("MapDetails"))
            if i < len(targets) and targets[i] in monsters}
    assert len(maps) > 80 and len(tools) > 25
    food = {key: [item["Effect"], item["Amount"]] for key, item in catalog.items()
            if item.get("Effect") in ("MoveSpdBoosts", "HpBaseBoosts", "BaseDmgBoosts", "WeaponPowerBoosts","MiningSpeedBoosts","ChoppinSpeedBoosts","CatchingSpeedBoosts")}
    layout = json.loads((HERE.parent / "lab/data/lab-layout.json").read_text(encoding="utf-8"))
    xy = lambda p: [p["x"], p["y"]]
    lab = {k: [xy(p) for p in layout[k]] for k in ("bonuses", "jewels")}
    lab.update(origin=xy(layout["origin"]), values=[float(r[12]) for r in table("JewelDesc")])
    ninja, res, rand = table("NinjaInfo"), table("Research"), table("RANDOlist")
    order = ninja[32]
    tome = [[float(r[1]), int(r[2]), float(r[3]), order.index(str(i)) if str(i) in order else -1]
            for i, r in enumerate(table("Tome"))]
    death = [[[key, targets.index(key) if key in targets else -1] for key in world]
             for world in table("DeathNoteMobs")]
    defence = {key: float(d) for key,d in re.findall(
        r'addNewMonster\("([^"]+)",\{[^}]*?Defence:([0-9.eE+\-]+)',src) if key in monsters}
    plush = [[i,j,float(x.split(",")[2])] for i,r in enumerate(table("GiftsPlushies"))
             if r[0] == "0" for j,x in enumerate(r[5:8]) if ",0," in x and "(Daily)" not in x]
    return dict(dungeonRanks=list(map(float,rand[29])), plush=plush, fountain=float(table("HoleFountUPG")[1][16][6]), lab=lab, tome=tome, death=death, defence=defence,
                farmStat=float(ninja[36][19]), merits=list(map(float,ninja[41][1::3])),
                rogue=list(map(float,res[47])), grid={i:float(table("ResGridSquares")[i][2]) for i in [47,48,49,127]},
                gridBoost=list(map(float,res[5])),
                royal=[float(res[41][0]),float(res[42][0]),float(table("ArmoryUpg")[45][5])],
                ore=[float(r[0][3]) for r in table("OreMunch")],
                atomDmg=float(table("AtomInfo")[9][4]), eventDmg=float(table("RandoListo2")[13][19]),
                exotic=[[float(r[3]),int(r[4])] for r in table("MarketExoticInfo")],
                shiny=[[int(rand[90][int(p[5])]) for p in row] for row in table("PetStats")[:4]],
                shinyValue=list(map(float,rand[92])),
                actions=actions, charges=charges, trap=trap, tools=tools, speeds=speeds, nodes=nodes, toolGear=toolGear, places=places, locations=locations, portals=portals, multi=multi, maps=maps, boosts=food,
                minehead=list(map(float,table("Research")[20])),
                damageFund=[[int(row[3]), float(row[4])] for row in table("ResourceFund")[4]],
                fish=[[float(row[7]) for row in group] for group in table("FishToolkitInfo")],
                fund=[[int(row[3]), float(row[4])] for row in table("ResourceFund")[0]],
                atom=float(table("AtomInfo")[1][4]),
                blessing=float(table("GodsInfo")[2][14]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", default=r"D:\Games\SteamLibrary\steamapps\common\Legends of Idleon")
    source, _ = gamecode.read_game(parser.parse_args().game)
    data = extract(source)
    (HERE / "skills-data.js").write_text(
        "// Generated by skills_extract.py\n"
        "const SKILLS_DATA = " + json.dumps(data, separators=(",", ":")) + ";\n"
        "if (typeof module !== 'undefined' && module.exports) module.exports = SKILLS_DATA;\n",
        encoding="utf-8")
    print({k: len(v) for k, v in data.items() if isinstance(v, (list, dict))})
