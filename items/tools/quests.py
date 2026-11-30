import re, json, sys, collections

BS = chr(92)


def obj_end(s, i):
    depth, q = 0, None
    while True:
        c = s[i]
        if q:
            if c == BS:
                i += 1
            elif c == q:
                q = None
        elif c in "\"'":
            q = c
        elif c in "([{":
            depth += 1
        elif c in ")]}":
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1


def jsobj(t):
    # quote bare keys that follow { or , (outside strings)
    out, i, q = [], 0, None
    while i < len(t):
        c = t[i]
        if q:
            out.append(c)
            if c == BS:
                out.append(t[i + 1]); i += 1
            elif c == q:
                q = None
        elif c == '"':
            q = c; out.append(c)
        elif c in "{,":
            out.append(c)
            m = re.match(r"(\w+):", t[i + 1:])
            if m:
                out.append('"%s":' % m.group(1)); i += m.end()
        elif t.startswith("!0", i):
            out.append("true"); i += 1
        elif t.startswith("!1", i):
            out.append("false"); i += 1
        else:
            out.append(c)
        i += 1
    return json.loads("".join(out))


def parse(s):
    out = []
    for m in re.finditer(r"addLine_(\w+)\(\{", s):
        st = m.end() - 1
        en = obj_end(s, st)
        body = s[st:en]
        if "QuestName:" not in body:
            continue
        try:
            d = jsobj(body)
        except Exception as e:
            print("fail", e, body[:150], file=sys.stderr)
            continue
        d["_kind"] = m.group(1)
        out.append(d)
    return out


if __name__ == "__main__":
    s = open(sys.argv[1], encoding="utf-8").read()
    q = parse(s)
    print(len(q))
    print(collections.Counter(x["_kind"] for x in q))
    print(collections.Counter(k for x in q for k in x))
    json.dump(q, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False)
    for x in q[:3]:
        print(x)
