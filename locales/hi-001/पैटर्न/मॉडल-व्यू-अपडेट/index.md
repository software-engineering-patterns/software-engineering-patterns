---
title: मॉडल-व्यू-अपडेट
slug: मॉडल-व्यू-अपडेट
category: user-interface
kind: pattern
summary: एक interface को अपरिवर्तनीय state, इसे render करने वाले एक शुद्ध view फ़ंक्शन, और संदेशों को अगली state में बदलने वाले एक शुद्ध update फ़ंक्शन के रूप में वर्णित करें, दुष्प्रभावों को डेटा के रूप में लौटाते हुए।
aliases:
  - मॉडल-व्यू-अपडेट
  - एमवीयू
  - एल्म आर्किटेक्चर
  - टीईए
  - Model-View-Update
  - MVU
  - The Elm Architecture
  - TEA
tags:
  - user-interface
  - unidirectional-data-flow
  - functional-programming
  - state-management
related:
  - मॉडल-व्यू-कंट्रोलर
  - मॉडल-व्यू-व्यूमॉडल
  - फ़्लक्स
  - रिड्यूसर
  - प्योर-फ़ंक्शन
  - बीजगणितीय-डेटा-टाइप
  - फ़ंक्शनल-कोर-इम्पेरेटिव-शेल
  - इवेंट-सोर्सिंग
---
# मॉडल-व्यू-अपडेट

## सारांश

Model-View-Update (MVU) एक interface को तीन हिस्सों से बनाता है। model सारी state रखने वाला एक अकेला अपरिवर्तनीय मान है। view उस model से screen के एक वर्णन तक एक [pure function](https://en.wikipedia.org/wiki/Pure_function) है। update फ़ंक्शन वर्तमान model और एक संदेश (कुछ जो हुआ) लेता है और अगला model लौटाता है, साथ में चलाने के लिए कोई भी दुष्प्रभाव, डेटा के रूप में वर्णित। एक छोटा runtime उन्हें एक loop में जोड़ता है, इसलिए डेटा केवल एक दिशा में बहता है।

## अन्य नाम

एमवीयू (MVU), The Elm Architecture, या TEA, [Elm programming language](https://en.wikipedia.org/wiki/Elm_(programming_language)) के नाम पर जहाँ यह उभरा। दूसरे ecosystems की libraries (F# के लिए Elmish, Go के लिए Bubble Tea, Rust के लिए Iced) वही नाम उपयोग करती हैं।

## उद्देश्य

एक interface में हर state बदलाव को स्पष्ट, केंद्रीकृत, और दोहराने योग्य बनाएँ, ताकि screen हमेशा एक मान का एक पूर्वानुमेय फ़ंक्शन हो, और ताकि तर्क को कुछ भी render किए बिना परखा जा सके।

## समस्या

एक shopping cart पृष्ठ पर विचार करें। यह एक API से products लोड करता है, उपयोगकर्ता को items जोड़ने, मात्राएँ बदलने, और पंक्तियाँ हटाने देता है, और एक coupon code स्वीकार करता है जिसे server द्वारा जाँचा जाना चाहिए। subtotal, discount, और “free shipping” banner उस सब पर निर्भर हैं।

परिवर्तनशील objects और observers के साथ बना, पृष्ठ पहले काम करता है। फिर bugs आते हैं। coupon जाँच उपयोगकर्ता के cart ख़ाली करने के बाद लौटती है, और discount एक ख़ाली cart पर दिखता है। एक मात्रा बदलना पंक्ति योग अद्यतन करता है लेकिन banner नहीं, क्योंकि banner ने एक अलग event को subscribe किया था। एक bug रिपोर्ट कहती है “कुछ चीज़ें करने के बाद, योग ग़लत था”, और कोई इसे दोहरा नहीं सकता क्योंकि state एक दर्जन objects में रहती है जिनमें से हर एक दूसरों के जवाब में बदला।

मूल कारण यह है कि state बिखरी है और बदलाव कई दिशाओं से आते हैं। “अभी state क्या है, और यह यहाँ कैसे पहुँची?” का उत्तर देने के लिए आपको अपने दिमाग़ में callbacks का एक जाल फिर से चलाना पड़ता है।

## संदर्भ और प्रभावी कारक

- **सत्य का एक स्रोत।** व्युत्पन्न मान (subtotal, discount, banner) कभी एक-दूसरे से असहमत नहीं होने चाहिए।
- **दोहराने योग्यता।** आप उपयोगकर्ता actions के एक क्रम से एक bug फिर से बनाना चाहते हैं, और आदर्श रूप से इसे एक test में replay करना।
- **asynchronous परिणाम देर से आते हैं।** server responses उपयोगकर्ता के आगे बढ़ जाने के बाद आ सकते हैं, और उन्हें जान-बूझकर संभाला जाना चाहिए।
- **दुष्प्रभाव परखना कठिन है।** गणना करते हुए fetch, store, या log करने वाले कोड को हर जगह mocks चाहिए।
- **सब कुछ शुरू से render करना धीमा लगता है।** एक भोले “हर बदलाव पर screen फिर से बनाएँ” को व्यावहारिक होने के लिए एक कुशल renderer (virtual DOM diffing, सूक्ष्म अद्यतन) चाहिए।
- **app के साथ औपचारिकता बढ़ती है।** हर अंतःक्रिया को एक संदेश प्रकार और update फ़ंक्शन में एक शाखा चाहिए।

## समाधान

interface को एक मान के इर्द-गिर्द एक loop में बदलें:

1. runtime वर्तमान **model** रखता है।
2. यह **view(model)** बुलाता है और परिणाम render करता है। view शुद्ध है: कोई state नहीं, कोई fetching नहीं, बस इसका एक वर्णन कि क्या दिखाना है और हर अंतःक्रिया को कौन सा **संदेश** उत्पन्न करना चाहिए।
3. जब उपयोगकर्ता अंतःक्रिया करता है, runtime वह संदेश dispatch करता है।
4. यह **update(message, model)** बुलाता है, जो एक नया model और **commands** की एक सूची लौटाता है (दुष्प्रभावों के वर्णन जैसे “products fetch करें” या “coupon SUMMER10 सत्यापित करें”)।
5. runtime नया model संग्रहीत करता है, फिर से render करता है, और commands execute करता है। हर command अंततः एक और संदेश उत्पन्न करता है, जो चरण 3 पर loop में फिर से प्रवेश करता है।

प्रतिभागी हैं:

- **Model**: उस सबका एक अपरिवर्तनीय record जिसकी screen को ज़रूरत है। ऐसे प्रकारों को प्राथमिकता दें जो अवैध states को अप्रदर्शनीय बनाते हैं (एक दूरस्थ संसाधन `loading`, `loaded`, या `failed` है, कभी “loading और failed” नहीं)।
- **Message**: हर उस event का एक [tagged union](https://en.wikipedia.org/wiki/Tagged_union) जिसे screen समझती है, उपयोगकर्ता actions और effect परिणाम दोनों।
- **Update**: एक शुद्ध फ़ंक्शन `(msg, model) => [model, commands]`। सभी state संक्रमण यहाँ रहते हैं।
- **View**: model से interface के एक virtual वर्णन तक एक शुद्ध फ़ंक्शन, अंतःक्रियाओं से जुड़े संदेशों के साथ।
- **Command**: एक दुष्प्रभाव का वर्णन करने वाला डेटा। update फ़ंक्शन कभी effects नहीं करता; यह runtime से करने को कहता है।
- **Runtime**: छोटा imperative shell जो render, dispatch, और commands चलाता है। Elm में यह भाषा में अंतर्निहित है; अन्यत्र यह एक library या कुछ दर्जन पंक्तियाँ है।

इसकी [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/) से तुलना करें, जहाँ view model observable properties और two-way bindings वाला एक परिवर्तनशील object है। MVU में कुछ भी two-way नहीं: view केवल संदेश उत्सर्जित करता है, और केवल update state उत्पन्न करता है। यह [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/) जैसा ही अनुशासन है, एक उपयोगकर्ता interface पर लागू।

## संरचना

```mermaid
flowchart LR
    Model[(Model)] -- view --> Html[Virtual view]
    Html -- user interaction --> Msg[Message]
    Msg -- update --> Model
    Msg -- update --> Cmd[Commands]
    Cmd -- runtime performs effect --> Msg
```

तीर loop के चारों ओर केवल एक दिशा में जाते हैं। view model नहीं बदल सकता, और update फ़ंक्शन screen या network को नहीं छू सकता। runtime एकमात्र हिस्सा है जो इनपुट और output करता है, यही बाक़ी सब कुछ को शुद्ध रहने देता है।

## उदाहरण

cart के लिए model, संदेश, और commands। ध्यान दें कि coupon परिणाम उस code को साथ रखता है जिसके लिए इसे जाँचा गया था, ताकि एक पुराना उत्तर पहचाना जा सके।

```typescript
export interface Product { sku: string; name: string; priceCents: number }
export interface CartLine { sku: string; quantity: number }

type Remote<T> = { status: "loading" } | { status: "loaded"; data: T } | { status: "failed"; error: string };
type Coupon = { code: string; state: "editing" | "checking" } | { code: string; state: "valid"; percentOff: number } | { code: string; state: "invalid" };

export interface Model {
  readonly products: Remote<readonly Product[]>;
  readonly lines: readonly CartLine[];
  readonly coupon: Coupon;
}

export type Msg =
  | { type: "ProductsLoaded"; products: Product[] }
  | { type: "ProductsFailed"; error: string }
  | { type: "AddToCart"; sku: string }
  | { type: "SetQuantity"; sku: string; quantity: number }
  | { type: "CouponTyped"; code: string }
  | { type: "ApplyCoupon" }
  | { type: "CouponChecked"; code: string; percentOff: number | null };

export type Cmd =
  | { type: "FetchProducts" }
  | { type: "CheckCoupon"; code: string };

export const init: [Model, Cmd[]] = [
  { products: { status: "loading" }, lines: [], coupon: { code: "", state: "editing" } },
  [{ type: "FetchProducts" }],
];
```

update फ़ंक्शन पृष्ठ का पूरा व्यवहार है। यह शुद्ध है, इसलिए हर मामला एक-पंक्ति test है।

```typescript
export function update(msg: Msg, model: Model): [Model, Cmd[]] {
  switch (msg.type) {
    case "ProductsLoaded":
      return [{ ...model, products: { status: "loaded", data: msg.products } }, []];
    case "ProductsFailed":
      return [{ ...model, products: { status: "failed", error: msg.error } }, []];
    case "AddToCart": {
      const existing = model.lines.find((l) => l.sku === msg.sku);
      const lines = existing
        ? model.lines.map((l) => (l.sku === msg.sku ? { ...l, quantity: l.quantity + 1 } : l))
        : [...model.lines, { sku: msg.sku, quantity: 1 }];
      return [{ ...model, lines }, []];
    }
    case "SetQuantity": {
      const lines = model.lines
        .map((l) => (l.sku === msg.sku ? { ...l, quantity: Math.max(0, Math.floor(msg.quantity)) } : l))
        .filter((l) => l.quantity > 0);
      return [{ ...model, lines }, []];
    }
    case "CouponTyped":
      return [{ ...model, coupon: { code: msg.code.toUpperCase(), state: "editing" } }, []];
    case "ApplyCoupon":
      if (model.coupon.code === "" || model.lines.length === 0) return [model, []];
      return [{ ...model, coupon: { code: model.coupon.code, state: "checking" } }, [{ type: "CheckCoupon", code: model.coupon.code }]];
    case "CouponChecked":
      if (msg.code !== model.coupon.code || model.coupon.state !== "checking") return [model, []]; // stale reply
      return [
        { ...model, coupon: msg.percentOff === null ? { code: msg.code, state: "invalid" } : { code: msg.code, state: "valid", percentOff: msg.percentOff } },
        [],
      ];
  }
}

export function totals(model: Model): { subtotalCents: number; discountCents: number; freeShipping: boolean } {
  const catalog = model.products.status === "loaded" ? model.products.data : [];
  const subtotalCents = model.lines.reduce((sum, line) => {
    const product = catalog.find((p) => p.sku === line.sku);
    return sum + (product ? product.priceCents * line.quantity : 0);
  }, 0);
  const discountCents = model.coupon.state === "valid" ? Math.round((subtotalCents * model.coupon.percentOff) / 100) : 0;
  return { subtotalCents, discountCents, freeShipping: subtotalCents - discountCents >= 50_00 };
}
```

view screen को डेटा के रूप में वर्णित करता है, events से जुड़े संदेशों के साथ। एक न्यूनतम `h` helper और runtime Elm के virtual DOM का स्थान लेते हैं; एक वास्तविक परियोजना एक कुशल diffing renderer उपयोग करेगी।

```typescript
type VNode = { tag: string; text?: string; attrs?: Record<string, string>; on?: Partial<Record<"click" | "input", (value: string) => Msg>>; children?: VNode[] };
const h = (tag: string, props: Omit<VNode, "tag" | "children"> = {}, children: VNode[] = []): VNode => ({ tag, ...props, children });
const usd = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

export function view(model: Model): VNode {
  if (model.products.status === "loading") return h("p", { text: "Loading products..." });
  if (model.products.status === "failed") return h("p", { text: `Could not load products: ${model.products.error}` });

  const t = totals(model);
  return h("main", {}, [
    h("ul", {}, model.products.data.map((p) =>
      h("li", {}, [h("span", { text: `${p.name} ${usd(p.priceCents)}` }), h("button", { text: "Add", on: { click: () => ({ type: "AddToCart", sku: p.sku }) } })]))),
    h("ul", {}, model.lines.map((line) =>
      h("li", {}, [
        h("span", { text: line.sku }),
        h("input", { attrs: { type: "number", value: String(line.quantity) }, on: { input: (v) => ({ type: "SetQuantity", sku: line.sku, quantity: Number(v) }) } }),
      ]))),
    h("input", { attrs: { value: model.coupon.code, placeholder: "Coupon" }, on: { input: (v) => ({ type: "CouponTyped", code: v }) } }),
    h("button", { text: model.coupon.state === "checking" ? "Checking..." : "Apply", on: { click: () => ({ type: "ApplyCoupon" }) } }),
    ...(model.coupon.state === "invalid" ? [h("p", { text: "That coupon is not valid." })] : []),
    h("p", { text: `Subtotal ${usd(t.subtotalCents)}, discount ${usd(t.discountCents)}` }),
    ...(t.freeShipping ? [h("p", { text: "You qualify for free shipping." })] : []),
  ]);
}
```

runtime एकमात्र अशुद्ध हिस्सा है: यह render, dispatch करता है, और commands को वास्तविक अनुरोधों में बदलता है।

```typescript
function render(node: VNode, dispatch: (msg: Msg) => void): HTMLElement {
  const el = document.createElement(node.tag);
  if (node.text !== undefined) el.textContent = node.text;
  for (const [name, value] of Object.entries(node.attrs ?? {})) el.setAttribute(name, value);
  if (node.on?.click) { const toMsg = node.on.click; el.addEventListener("click", () => dispatch(toMsg(""))); }
  if (node.on?.input) { const toMsg = node.on.input; el.addEventListener("change", () => dispatch(toMsg((el as HTMLInputElement).value))); }
  for (const child of node.children ?? []) el.append(render(child, dispatch));
  return el;
}

async function perform(cmd: Cmd): Promise<Msg> {
  switch (cmd.type) {
    case "FetchProducts":
      try {
        const res = await fetch("/api/products");
        if (!res.ok) return { type: "ProductsFailed", error: `HTTP ${res.status}` };
        return { type: "ProductsLoaded", products: (await res.json()) as Product[] };
      } catch (e) {
        return { type: "ProductsFailed", error: String(e) };
      }
    case "CheckCoupon": {
      const res = await fetch(`/api/coupons/${encodeURIComponent(cmd.code)}`).catch(() => null);
      const body = res?.ok ? ((await res.json()) as { percentOff: number }) : null;
      return { type: "CouponChecked", code: cmd.code, percentOff: body?.percentOff ?? null };
    }
  }
}

export function start(root: HTMLElement): void {
  let [model, initialCmds] = init;
  const dispatch = (msg: Msg): void => {
    const [next, cmds] = update(msg, model);
    model = next;
    root.replaceChildren(render(view(model), dispatch));
    for (const cmd of cmds) void perform(cmd).then(dispatch);
  };
  root.replaceChildren(render(view(model), dispatch));
  for (const cmd of initialCmds) void perform(cmd).then(dispatch);
}

start(document.getElementById("cart")!);
```

समस्या कथन की race अब `update` में एक-पंक्ति नियम है: एक ऐसे code के लिए `CouponChecked` संदेश जो अब जाँचा नहीं जा रहा अनदेखा किया जाता है। और यह एक browser के बिना परखा जाता है:

```typescript
const [checking] = update({ type: "ApplyCoupon" }, { ...init[0], lines: [{ sku: "TEA-01", quantity: 1 }], coupon: { code: "SUMMER10", state: "editing" } });
const [retyped] = update({ type: "CouponTyped", code: "WINTER5" }, checking);
const [after] = update({ type: "CouponChecked", code: "SUMMER10", percentOff: 10 }, retyped);
console.assert(after.coupon.state === "editing" && after.coupon.code === "WINTER5");
```

## कब उपयोग करें

- state एक screen के कई हिस्सों में साझा है और व्युत्पन्न मान कभी असहमत नहीं होने चाहिए।
- आपको दोहराने योग्य व्यवहार चाहिए: संदेश logging, sessions replay करना, या time-travel debugging।
- asynchronous परिणाम उपयोगकर्ता actions के साथ race कर सकते हैं और आप चाहते हैं कि वे races एक दृश्य जगह में संभाली जाएँ।
- आपकी भाषा में tagged unions और संपूर्ण matching का अच्छा समर्थन है (Elm, F#, Rust, TypeScript, Swift)।
- आपकी rendering परत state से कुशलता से फिर से render कर सकती है (एक virtual DOM, एक diffing terminal renderer, एक immediate-mode GUI)।

## कब उपयोग न करें

- आपके platform का renderer retained-mode और imperative है, बिना diffing के। हर संदेश पर widgets फिर से बनाना धीमा होगा और focus और scroll स्थिति खो देगा; [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/) या [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/) बेहतर फिट हैं।
- interface अधिकतर स्थिर है कुछ अलग-थलग interactive widgets के साथ। स्थानीय घटक state सरल है।
- उच्च-आवृत्ति अद्यतन (drag handles, 60 frames प्रति सेकंड पर animations) जहाँ हर pixel बदलाव को एक global update फ़ंक्शन से route करना बर्बादी है। उन्हें स्थानीय state में रखें।
- आपकी टीम अपरिवर्तनीय डेटा और tagged unions से अपरिचित है और app छोटा है; सीखने का वक्र हावी होगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सत्य का एक स्रोत; व्युत्पन्न मान असहमत नहीं हो सकते | हर अंतःक्रिया को एक संदेश प्रकार और एक update शाखा चाहिए |
| update और view शुद्ध हैं और आसानी से परखने योग्य | शुरू से render करने के लिए एक कुशल renderer चाहिए |
| संदेश log bugs को दोहराने योग्य और debug करने योग्य बनाता है | बड़े apps को model और संदेशों का जान-बूझकर विघटन चाहिए |
| दुष्प्रभाव स्पष्ट हैं, लौटाए डेटा के रूप में | स्थानीय, क्षणिक state (hover, focus) को globally route करना अटपटा है |
| races एक दृश्य फ़ंक्शन में संभाली जाती हैं | गहरी संरचनाओं के अपरिवर्तनीय अद्यतन helpers के बिना शब्दबहुल हैं |

केंद्रीय तनाव केंद्रीकरण बनाम स्थानीयता है। सब कुछ एक update फ़ंक्शन के ज़रिए route करना वह है जो व्यवहार को पूर्वानुमेय और replay योग्य बनाता है, और यही एक बड़े application को एक विशाल switch कथन जैसा महसूस कराता है। इसे nesting से हल करें: model और संदेशों को सुविधा के अनुसार बाँटें, हर सुविधा को अपना update और view दें, और उन्हें एक parent में जोड़ें, जबकि वास्तव में स्थानीय, क्षणिक state (एक खुला dropdown) को rendering परत में छोड़ें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **दूरस्थ डेटा को एक union के रूप में मॉडल करें।** `loading | loaded | failed` तीन booleans से बेहतर है जो एक-दूसरे का खंडन कर सकते हैं।
- **संदेशों को भूतकाल तथ्य या स्पष्ट इरादे बनाएँ।** `CouponChecked` और `AddToCart` एक log में अच्छे पढ़ते हैं; `SetState` आपको कुछ नहीं बताता।
- **async परिणामों को tag करें** उससे जो अनुरोध की पहचान करता है (ऊपर coupon code, या एक अनुरोध counter), ताकि पुराने उत्तर छोड़े जा सकें।
- **commands को डेटा के रूप में रखें।** जिस क्षण update सीधे `fetch` बुलाता है, आप शुद्धता और परखने योग्यता खो देते हैं।
- **Subscriptions** (timers, WebSocket संदेश, window resize) Elm में इनपुट का एक तीसरा प्रकार हैं; उन्हें runtime द्वारा पंजीकृत संदेश स्रोतों के रूप में मॉडल करें।
- **update को एक table के रूप में परखें।** एक model और एक संदेश दिए जाने पर, अगला model और commands assert करें। कोई mocks नहीं चाहिए।
- **संपूर्ण switches उपयोग करें।** TypeScript के strict मोड और एक union return प्रकार के साथ, एक अनुपस्थित मामला एक compile त्रुटि है।

## ज्ञात उपयोग

- एल्म, जहाँ पैटर्न उत्पन्न हुआ और जहाँ runtime इसे लागू करता है।
- रिडक्स, जो अपने दस्तावेज़ीकरण में Elm को एक प्रभाव के रूप में श्रेय देता है; एक Redux reducer अंतर्निहित commands के बिना एक update फ़ंक्शन है।
- एफ़# के लिए Elmish, और Fabulous, जो इसे mobile और desktop apps पर लागू करता है।
- बबल टी, terminal उपयोगकर्ता interfaces के लिए The Elm Architecture पर आधारित एक Go framework।
- आइस्ड, Elm से प्रेरित एक Rust GUI library।
- स्विफ़्ट के लिए The Composable Architecture, जो Elm और Redux से प्रेरणा लेता है।

## संबंधित पैटर्न

- [रिड्यूसर](../रिड्यूसर/): MVU के update के केंद्र में शुद्ध `(state, action) => state` फ़ंक्शन।
- [फ़्लक्स](../फ़्लक्स/): एक dispatcher और stores के साथ Facebook की एकदिशीय architecture; MVU में एक store है और कोई अलग dispatcher नहीं।
- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): अपरिवर्तनीय state और संदेशों के बजाय observers के साथ परिवर्तनशील model।
- [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/): two-way bindings के साथ परिवर्तनशील view model; MVU सख़्ती से एक-तरफ़ा है।
- [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/): वह सामान्य डिज़ाइन जिसे MVU लागू करता है, runtime को shell के रूप में।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): view और update को क्या होना चाहिए।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): संदेशों और model states को type करने का स्वाभाविक तरीक़ा।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): MVU में एक संदेश log एक event store का एक छोटा, in-memory चचेरा भाई है।

## संदर्भ और आगे पढ़ने के लिए

- Evan Czaplicki और योगदानकर्ता, “The Elm Architecture”, *An Introduction to Elm*। <https://guide.elm-lang.org/architecture/>
- “Commands and Subscriptions”, *An Introduction to Elm*। <https://guide.elm-lang.org/effects/>
- Evan Czaplicki, “A Farewell to FRP”, elm-lang.org, 2016। <https://elm-lang.org/news/farewell-to-frp>
- Redux दस्तावेज़ीकरण, “Prior Art”। <https://redux.js.org/understanding/history-and-design/prior-art>
- Redux दस्तावेज़ीकरण, “Three Principles”। <https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Elmish दस्तावेज़ीकरण। <https://elmish.github.io/elmish/>
- Bubble Tea, Charm। <https://github.com/charmbracelet/bubbletea>
- Point-Free, “The Composable Architecture”। <https://github.com/pointfreeco/swift-composable-architecture>
- Wikipedia, “Elm (programming language)”। <https://en.wikipedia.org/wiki/Elm_(programming_language)>
