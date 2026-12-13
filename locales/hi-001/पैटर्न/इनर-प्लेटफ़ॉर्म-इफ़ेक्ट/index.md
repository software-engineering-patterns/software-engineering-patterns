---
title: इनर-प्लेटफ़ॉर्म इफ़ेक्ट
slug: इनर-प्लेटफ़ॉर्म-इफ़ेक्ट
category: anti-patterns
kind: anti-pattern
summary: एक सिस्टम को इतना configurable बनाया जाता है कि यह उस platform की एक धीमी, कमज़ोर प्रति बन जाता है जिस पर इसे बनाया गया था।
aliases:
  - आंतरिक प्लेटफ़ॉर्म प्रभाव
  - इनर प्लेटफ़ॉर्म
  - प्लेटफ़ॉर्म के अंदर प्लेटफ़ॉर्म
  - Inner-Platform Effect
  - Inner Platform
tags:
  - over-engineering
  - configurability
  - abstraction
  - maintainability
related:
  - सेकंड-सिस्टम-इफ़ेक्ट
  - पहिये-का-पुनराविष्कार
  - रूल्स-इंजन
  - एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल
  - हार्ड-कोडिंग
  - अनुमानित-सामान्यता
  - इंटरप्रेटर
  - एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
---
# इनर-प्लेटफ़ॉर्म इफ़ेक्ट

## सारांश

inner-platform effect तब होता है जब एक टीम एक application को इतना अनुकूलन योग्य, इतना generic, इतना “कोई भी इसे बिना deploy के बदल सकता है” बनाती है, कि application अपना type सिस्टम, अपनी query भाषा, अपना control flow, और अंततः अपनी debugger-रहित programming भाषा उगा लेता है। परिणाम उस platform की एक प्रतिकृति है जिस पर यह चलता है (database, भाषा, operating सिस्टम), सिवाय इसके कि धीमा, कम सुरक्षित, बिना tooling के, और केवल उन लोगों द्वारा समझा जाता है जिन्होंने इसे बनाया। आप फिर से programs लिखते हुए समाप्त होते हैं, बस एक बदतर भाषा में।

## अन्य नाम

इनर प्लेटफ़ॉर्म (Inner Platform)। नाम Alex Papadimoulis से आता है, जिन्होंने अप्रैल 2006 में The Daily WTF पर इसे “एक सिस्टम को इतना अनुकूलन योग्य डिज़ाइन करने का परिणाम कि यह उस platform की एक ख़राब प्रतिकृति बन जाता है जिसके साथ इसे डिज़ाइन किया गया था” के रूप में वर्णित किया। विचार नाम से पुराना है: [Greenspun's tenth rule](https://en.wikipedia.org/wiki/Greenspun%27s_tenth_rule) मज़ाक करता है कि कोई भी पर्याप्त रूप से जटिल C या Fortran program Common Lisp के आधे का एक तदर्थ, अनौपचारिक रूप से निर्दिष्ट, bugs से भरा, धीमा implementation रखता है। संबंधित अवलोकनों में “soft coding” और “configuration जो एक भाषा बन गया” समस्या शामिल हैं।

## लक्षण

- **`Tables` या `Fields` नामक एक table।** database schema एक schema का वर्णन करता है: `entity`, `attribute`, `value` columns, या एक `custom_fields` table जिसके ज़रिए हर feature पढ़ती है। यह वहाँ उपयोग किया [एंटिटी-एट्रिब्यूट-वैल्यू मॉडल](../एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल/) है जहाँ वास्तविक tables काम करतीं।
- **control flow के साथ configuration।** JSON या YAML (YAML Ain't Markup Language) files जिनमें `if`, `and`, `or`, loops, variable assignment, या अन्य config प्रविष्टियों के संदर्भ हैं। एक बार config में conditionals हों, यह बिना compiler के कोड है।
- **एक घर में बना expression evaluator।** कहीं एक function है जो `{ op: "gt", left: ..., right: ... }` nodes के एक पेड़ पर चलता है। इसने पिछली तिमाही string functions उगाए और इस तिमाही date अंकगणित।
- **“व्यावसायिक users इसे बदल सकते हैं” जिसे engineering के बाहर कोई कभी नहीं करता।** Papadimoulis का मुख्य अवलोकन: अनुकूलन इतना जटिल हो जाता है कि केवल एक programmer इसे संशोधित कर सकता है। वादा की गई स्व-सेवा कभी नहीं आती।
- **features जो platform में पहले से थीं, फिर से बनाई गईं।** database के grants के ऊपर custom अनुमति सिस्टम, database के transactions के ऊपर custom transaction logs, भाषा के types के ऊपर custom type checking।
- **bugs जिन्हें tooling पकड़ लेती।** नियम field नामों में typos production में runtime पर विफल होते हैं, क्योंकि कोई compiler, linter, या test runner आंतरिक भाषा को नहीं समझता।
- **database में print statement द्वारा debugging।** आप एक नियम के अंदर एक breakpoint set नहीं कर सकते, इसलिए developers एक table में logging पंक्तियाँ जोड़ते हैं।

## कारण

- **deploys से बचने की एक वास्तविक इच्छा।** releases धीमे और दर्दनाक थे, इसलिए टीम ने तर्क को वहाँ ले गई जहाँ यह बिना release के बदल सके। अंतर्निहित समस्या (धीमी delivery) अनसुलझी रहती है जबकि workaround बढ़ता है।
- **प्रत्याशित विविधता जो कभी नहीं आई।** designers हर संभव भविष्य नियम की कल्पना करते हैं और उन सबको व्यक्त करने के लिए एक generic engine बनाते हैं। यह architectural पैमाने पर [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है।
- **developers या बदलाव प्रक्रियाओं पर अविश्वास।** “हम व्यवसाय को इसे configure करने देंगे” कभी-कभी कोड के लिए एक धीमी स्वीकृति प्रक्रिया के आसपास का एक तरीका है।
- **meta-समस्या का आकर्षण।** एक generic engine बनाना पाँचवाँ छूट नियम बनाने से अधिक दिलचस्प है। Fred Brooks का [सेकंड-सिस्टम इफ़ेक्ट](../सेकंड-सिस्टम-इफ़ेक्ट/) हर विचार को एक साथ शामिल करने की एक संबंधित इच्छा का वर्णन करता है।
- **platform की अज्ञानता।** एक टीम जो नहीं जानती कि database JSON columns, check constraints, या views का समर्थन करता है वह उन चीज़ों को application में फिर से बनाएगी।
- **क्रमिक बहाव।** यह एक flag के रूप में शुरू होता है, flags की एक सूची बनता है, एक शर्त बनता है, फिर `and` के साथ एक शर्त, फिर nested शर्तें, फिर variables। कोई एकल क़दम एक भाषा बनाने जैसा नहीं दिखता।

## परिणाम

- **आप platform के उपकरण खो देते हैं।** compilers, type checkers, IDE (integrated development environment) navigation, refactoring उपकरण, debuggers, profilers, test frameworks, code review diffs, और version इतिहास सभी कोड पर काम करते हैं। उनमें से कोई एक `rules` table में पंक्तियों पर काम नहीं करता।
- **प्रदर्शन प्रभावित होता है।** हर operation एक interpreter से होकर गुज़रता है जो स्वयं platform पर चलता है। एक EAV (entity-attribute-value) query जो एक indexed lookup होती एक दर्जन self-joins बन जाती है जिन्हें query planner अनुकूलित नहीं कर सकता।
- **अखंडता चली गई।** foreign keys, check constraints, और types जिन्हें database या compiler लागू करता हाथ से फिर से लागू करने होंगे, और आमतौर पर नहीं होते।
- **केवल विशेषज्ञ इसे बदल सकते हैं।** आंतरिक भाषा का कोई दस्तावेज़ीकरण नहीं, कोई Stack Overflow नहीं, और पढ़ने लायक कोई त्रुटि संदेश नहीं। ज्ञान एक या दो लोगों में केंद्रित होता है, जो एक [हीरो डेवलपर](../हीरो-डेवलपर/) गतिशीलता को पोषित करता है।
- **बदलाव अधिक जोखिम भरा है, सुरक्षित नहीं।** एक configuration बदलाव जो code review और परीक्षणों को दरकिनार करता है production को उतनी ही आसानी से गिरा सकता है जितना एक बुरा deploy, कम दृश्यता के साथ।
- **आंतरिक platform बढ़ता रहता है।** हर लापता feature (loops, functions, त्रुटि handling) माँग पर जोड़ी जाती है। पर्याप्त समय दिए जाने पर, यह एक सामान्य-उद्देश्य भाषा पर अभिसरित होता है, संयोग से डिज़ाइन की गई।

## उदाहरण

एक online store चाहता है कि marketing engineering के बिना promotions बनाए। टीम एक “promotion नियम engine” बनाती है जिसमें नियम एक छोटी expression भाषा के साथ JSON दस्तावेज़ों के रूप में संग्रहीत हैं।

```typescript
type Expr =
  | { op: "literal"; value: number | string | boolean }
  | { op: "field"; path: string }
  | { op: "var"; name: string }
  | { op: "gt" | "lt" | "eq"; left: Expr; right: Expr }
  | { op: "and" | "or"; args: Expr[] }
  | { op: "mul" | "add" | "sub"; left: Expr; right: Expr }
  | { op: "if"; cond: Expr; then: Expr; else: Expr }
  | { op: "let"; name: string; value: Expr; body: Expr }
  | { op: "sum"; listPath: string; itemExpr: Expr };

interface PromotionRow { id: string; name: string; active: boolean; discountExpr: Expr }

type Scope = Record<string, unknown>;

function lookup(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>(
    (acc, key) => (acc as Record<string, unknown> | undefined)?.[key],
    obj,
  );
}

// The interpreter grows a new case every sprint.
function evaluate(expr: Expr, ctx: unknown, scope: Scope = {}): unknown {
  switch (expr.op) {
    case "literal": return expr.value;
    case "field": return lookup(ctx, expr.path);
    case "var": return scope[expr.name];
    case "gt": return Number(evaluate(expr.left, ctx, scope)) > Number(evaluate(expr.right, ctx, scope));
    case "lt": return Number(evaluate(expr.left, ctx, scope)) < Number(evaluate(expr.right, ctx, scope));
    case "eq": return evaluate(expr.left, ctx, scope) === evaluate(expr.right, ctx, scope);
    case "and": return expr.args.every((a) => Boolean(evaluate(a, ctx, scope)));
    case "or": return expr.args.some((a) => Boolean(evaluate(a, ctx, scope)));
    case "mul": return Number(evaluate(expr.left, ctx, scope)) * Number(evaluate(expr.right, ctx, scope));
    case "add": return Number(evaluate(expr.left, ctx, scope)) + Number(evaluate(expr.right, ctx, scope));
    case "sub": return Number(evaluate(expr.left, ctx, scope)) - Number(evaluate(expr.right, ctx, scope));
    case "if": return evaluate(expr.cond, ctx, scope) ? evaluate(expr.then, ctx, scope) : evaluate(expr.else, ctx, scope);
    case "let": return evaluate(expr.body, ctx, { ...scope, [expr.name]: evaluate(expr.value, ctx, scope) });
    case "sum": {
      const items = (lookup(ctx, expr.listPath) as unknown[] | undefined) ?? [];
      return items.reduce<number>((total, item) => total + Number(evaluate(expr.itemExpr, item, scope)), 0);
    }
  }
}

// "Gold customers get 10% off carts over $100", as stored in the database.
const goldTenPercent: PromotionRow = {
  id: "promo-17",
  name: "Gold 10%",
  active: true,
  discountExpr: {
    op: "let",
    name: "subtotal",
    value: { op: "sum", listPath: "items", itemExpr: { op: "mul", left: { op: "field", path: "qty" }, right: { op: "field", path: "priceCents" } } },
    body: {
      op: "if",
      cond: { op: "and", args: [
        { op: "eq", left: { op: "field", path: "customer.tier" }, right: { op: "literal", value: "gold" } },
        { op: "gt", left: { op: "var", name: "subtotal" }, right: { op: "literal", value: 10_000 } },
      ] },
      then: { op: "mul", left: { op: "var", name: "subtotal" }, right: { op: "literal", value: 0.1 } },
      else: { op: "literal", value: 0 },
    },
  },
};

const cart = { customer: { tier: "gold" }, items: [{ sku: "KETTLE", qty: 1, priceCents: 12_000 }] };
console.log(evaluate(goldTenPercent.discountExpr, cart)); // 1200
```

TypeScript स्वयं ठीक है। समस्या यह है कि यह क्या बन गया है: `let`, `if`, और `sum` के साथ एक छोटा Lisp, JSON के रूप में संग्रहीत। marketing में किसी ने कभी इनमें से एक हाथ से नहीं लिखा; engineers उन्हें लिखते हैं, एक admin screen में paste करते हैं, और आशा करते हैं। `"customer.tier"` में एक typo चुपचाप `undefined` देता है, इसलिए नियम कभी fire नहीं होता और कोई ध्यान नहीं देता जब तक एक ग्राहक शिकायत न करे। नियमों के लिए कोई unit tests नहीं, code review में कोई diff नहीं, और इसका नाम बदलने से पहले `customer.tier` पढ़ने वाले हर नियम को खोजने का कोई तरीका नहीं। अगली तिमाही का अनुरोध (“केवल सप्ताह के दिनों में, और मुफ़्त shipping के साथ stacked नहीं”) का मतलब interpreter में date functions और नियम क्रम की एक धारणा जोड़ना है। engine पहले से variables, conditionals, और पुनरावृत्ति को फिर से लागू करता है, जो TypeScript में हमेशा से था।

## रीफ़ैक्टर किया गया समाधान

तर्क को host भाषा में वापस रखें, और केवल parameters को configurable बनाएँ। पूछें कि सप्ताह दर सप्ताह वास्तव में क्या बदलता है। आमतौर पर यह संख्याओं और सूचियों का एक छोटा समूह है (thresholds, प्रतिशत, योग्य tiers, तिथियाँ), जबकि नियमों के आकार शायद ही कभी बदलते हैं और जब बदलते हैं तो एक code review के लायक हैं।

```typescript
interface CartItem { sku: string; qty: number; priceCents: number }
interface Cart { customerTier: "standard" | "silver" | "gold"; items: CartItem[] }

const subtotalOf = (cart: Cart): number =>
  cart.items.reduce((sum, i) => sum + i.qty * i.priceCents, 0);

// Each promotion kind is ordinary, typed, tested code.
interface Promotion {
  readonly id: string;
  discountCents(cart: Cart, now: Date): number;
}

interface TierThresholdParams {
  id: string;
  tiers: ReadonlyArray<Cart["customerTier"]>;
  minSubtotalCents: number;
  percentOff: number;
  validFrom: Date;
  validUntil: Date;
}

class TierThresholdPromotion implements Promotion {
  constructor(private readonly p: TierThresholdParams) {
    if (p.percentOff <= 0 || p.percentOff > 50) throw new RangeError(`percentOff out of range for ${p.id}`);
  }
  get id(): string { return this.p.id; }
  discountCents(cart: Cart, now: Date): number {
    if (now < this.p.validFrom || now > this.p.validUntil) return 0;
    if (!this.p.tiers.includes(cart.customerTier)) return 0;
    const subtotal = subtotalOf(cart);
    return subtotal > this.p.minSubtotalCents ? Math.round((subtotal * this.p.percentOff) / 100) : 0;
  }
}

// Marketing edits parameters through a validated form; engineers add new kinds in code.
type PromotionConfig = { kind: "tier-threshold" } & Omit<TierThresholdParams, "validFrom" | "validUntil"> & {
  validFrom: string;
  validUntil: string;
};

function buildPromotion(cfg: PromotionConfig): Promotion {
  switch (cfg.kind) {
    case "tier-threshold":
      return new TierThresholdPromotion({ ...cfg, validFrom: new Date(cfg.validFrom), validUntil: new Date(cfg.validUntil) });
  }
}

const promo = buildPromotion({
  kind: "tier-threshold", id: "promo-17", tiers: ["gold"],
  minSubtotalCents: 10_000, percentOff: 10,
  validFrom: "2026-11-01T00:00:00Z", validUntil: "2026-12-31T23:59:59Z",
});
const cart: Cart = { customerTier: "gold", items: [{ sku: "KETTLE", qty: 1, priceCents: 12_000 }] };
console.log(promo.discountCents(cart, new Date("2026-12-01T12:00:00Z"))); // 1200
```

promotion प्रकार एक [स्ट्रैटेजी](../स्ट्रैटेजी/) परिवार हैं: हर एक एक class है जिसे compiler जाँचता है, IDE navigate कर सकता है, और एक unit test कवर कर सकता है। configurable सतह सीमा पर सत्यापन के साथ एक typed record है, जिसे marketing वास्तव में संपादित कर सकता है, क्योंकि यह एक expression पेड़ के बजाय “tiers”, “minimum”, और “percent” माँगता है। जब marketing एक नए प्रकार का promotion माँगता है, एक engineer एक दोपहर में एक class जोड़ता है और यह सामान्य pipeline से ship होता है। अगर deploys इसके स्वीकार्य लगने के लिए बहुत धीमे हैं, तो इसके आसपास routing करने के बजाय [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) ठीक करें।

एक मौजूदा आंतरिक platform से वहाँ कैसे पहुँचें:

1. **सूची बनाएँ कि नियम वास्तव में क्या करते हैं।** नियम table को query करें और आकार द्वारा समूहित करें। आप आमतौर पर अलग parameters के साथ मुट्ठी भर विशिष्ट patterns पाएँगे।
2. **हर pattern को एक class या function के रूप में लिखें**, characterization tests के साथ जो हर मौजूदा नियम को interpreter और नए कोड दोनों से चलाते हैं और परिणामों की तुलना करते हैं।
3. **पंक्तियों को parameter records में migrate करें**, एक समय में एक आकार, और interpreter features हटाएँ जैसे-जैसे उनका आख़िरी user ग़ायब होता है।
4. **एक escape hatch केवल तभी रखें अगर इसका उपयोग होता है।** अगर एक या दो नियम वास्तव में एक-बार के हैं, तो उन्हें भी कोड के रूप में लिखें।
5. **शेष वास्तविक configuration** (feature switches, thresholds) को [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/) या एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) सिस्टम में ले जाएँ, जो मानों के लिए डिज़ाइन किए गए हैं, तर्क के लिए नहीं।

## कब उपयोग करें

ऐसे मामले हैं जहाँ आपके platform के अंदर एक platform बनाना product है, या लागत उचित है:

- **आप एक प्लेटफ़ॉर्म बना रहे हैं।** स्प्रेडशीट सूत्र, वर्कफ़्लो बिल्डर, लो-कोड उपकरण, और गेम मॉडिंग सिस्टम जानबूझकर आंतरिक प्लेटफ़ॉर्म हैं; उनके उपयोगकर्ता ग्राहक हैं, और टीम एक संपादक, दस्तावेज़ीकरण, त्रुटि संदेशों, और एक परीक्षण कहानी में निवेश करती है।
- **अविश्वसनीय या तृतीय-पक्ष कोड को सैंडबॉक्स करना होगा।** एक प्रतिबंधित भाषा जो केवल वह छू सकती है जो आप उजागर करते हैं (जैसे जावा प्लेटफ़ॉर्म को पोर्टेबिलिटी और अलगाव के लिए डिज़ाइन किया गया था) मनमाना होस्ट कोड चलाने से सुरक्षित है।
- **एक वास्तविक डोमेन विशेषज्ञ दर्शक मौजूद है और इसका उपयोग करते देखा गया है।** सैकड़ों नियम बनाए रखने वाले बीमांकक या कर विशेषज्ञ एक [रूल्स इंजन](../रूल्स-इंजन/) या एक [Domain-Specific Language](https://en.wikipedia.org/wiki/Domain-specific_language) को उचित ठहरा सकते हैं, विशेष रूप से टूलिंग के साथ एक परिपक्व तैयार वाला।
- **बहुत अलग होस्ट में पोर्टेबिलिटी।** अटपटी या गैर-पोर्टेबल निचले-स्तर की सेवाओं पर एक अमूर्तन परत एक पतले आंतरिक प्लेटफ़ॉर्म के लायक हो सकती है, जब तक यह पतली रहे।

## कब उपयोग न करें

- **जब engineers ही एकमात्र लोग हैं जो “configuration” संपादित करते हैं।** तब यह एक बदतर भाषा में कोड है। इसे वास्तविक वाली में लिखें।
- **जब प्रेरणा धीमे deploys से बचना है।** release प्रक्रिया ठीक करें; एक तेज़ pipeline हर बदलाव में मदद करती है, जबकि एक नियम engine केवल उन बदलावों में मदद करता है जिन्हें यह व्यक्त कर सकता है।
- **जब database पहले से feature प्रदान करता है।** एक EAV schema का आविष्कार करने से पहले वास्तविक tables, columns, constraints, और JSON columns का उपयोग करें।
- **जब विविधता मुट्ठी भर parameters है।** एक typed configuration record काफ़ी है। विपरीत विफलता, हर threshold की [हार्ड कोडिंग](../हार्ड-कोडिंग/), भी बुरी है, लेकिन इलाज parameters है, एक भाषा नहीं।
- **जब आप आंतरिक भाषा के लिए tooling वहन नहीं कर सकते।** एक editor, सत्यापन, परीक्षण, और versioning के बिना, आंतरिक platform उस कोड से अधिक खर्च करेगा जिसे इसने बदला।

## संबंधित पैटर्न

- [सेकंड-सिस्टम इफ़ेक्ट](../सेकंड-सिस्टम-इफ़ेक्ट/): सामान्य, सब-कुछ-शामिल संस्करण बनाने की इच्छा; आंतरिक platforms अक्सर एक दूसरे सिस्टम के हिस्से के रूप में आते हैं।
- [पहिये का पुनराविष्कार](../पहिये-का-पुनराविष्कार/): एक मौजूदा library या उपकरण को फिर से बनाना। inner-platform effect विशेष मामला है जहाँ आप जो पहिया पुनराविष्कृत करते हैं वह platform है जिस पर आप खड़े हैं।
- [रूल्स इंजन](../रूल्स-इंजन/): एक आंतरिक नियम भाषा का वैध, जानबूझकर संस्करण। अंतर इरादा, दर्शक, और tooling में निवेश है।
- [एंटिटी-एट्रिब्यूट-वैल्यू मॉडल](../एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल/): database-स्वाद वाला आंतरिक platform, data के रूप में संग्रहीत एक schema के साथ।
- [हार्ड कोडिंग](../हार्ड-कोडिंग/): विपरीत चरम; स्वस्थ मध्य तर्क के लिए कोड और मानों के लिए configuration है।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): ऐसा लचीलापन बनाने का code smell जो किसी ने नहीं माँगा, जिसे आंतरिक platforms सिस्टम पैमाने पर समाहित करते हैं।
- [इंटरप्रेटर](../इंटरप्रेटर/): वह डिज़ाइन pattern जिसे आंतरिक platform आमतौर पर पुनराविष्कृत करता है, अक्सर अनजाने में।
- [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/): जहाँ वे मान हैं जो वास्तव में environment या समय के अनुसार बदलते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Alex Papadimoulis, “The Inner-Platform Effect”, The Daily WTF, 21 अप्रैल 2006। वह लेख जिसने anti-pattern को नाम दिया। <https://thedailywtf.com/articles/The_Inner-Platform_Effect>
- Wikipedia, “Inner-platform effect”। <https://en.wikipedia.org/wiki/Inner-platform_effect>
- Wikipedia, “Entity–attribute–value model”। <https://en.wikipedia.org/wiki/Entity%E2%80%93attribute%E2%80%93value_model>
- Wikipedia, “Greenspun's tenth rule”। <https://en.wikipedia.org/wiki/Greenspun%27s_tenth_rule>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, वर्षगाँठ संस्करण, Addison-Wesley, 1995। अति-सामान्य डिज़ाइनों की ओर खिंचाव पर निबंध “The Second-System Effect”।
- William J. Brown, Raphael C. Malveau, Hays W. “Skip” McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998।
- Martin Fowler, *Domain-Specific Languages*, Addison-Wesley, 2010। कब एक embedded या बाहरी भाषा बनाने लायक है, और इसे छोटा कैसे रखें।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Speculative Generality और अप्रयुक्त लचीलेपन को हटाने वाले refactorings को कवर करता है। <https://refactoring.com/>
- Bill Karwin, *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2010। Entity-Attribute-Value पर इसका अध्याय इस समस्या के database रूप का वर्णन करता है।
