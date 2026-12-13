---
title: इंटरप्रेटर
slug: इंटरप्रेटर
category: object-oriented-design
kind: pattern
summary: किसी छोटी भाषा के व्याकरण को एक क्लास पदानुक्रम के रूप में दर्शाएँ और उन ऑब्जेक्ट के एक ट्री पर चलकर उस भाषा के वाक्यों का मूल्यांकन करें।
aliases:
  - इंटरप्रेटर
  - Interpreter
tags:
  - gof
  - behavioral
  - domain-specific-language
  - abstract-syntax-tree
related:
  - कंपोज़िट
  - विज़िटर
  - स्पेसिफ़िकेशन
  - रूल्स-इंजन
  - पार्सर-कॉम्बिनेटर
  - बीजगणितीय-डेटा-टाइप
  - फ़्लाईवेट
  - क्वेरी-ऑब्जेक्ट
---
# इंटरप्रेटर

## सारांश

इंटरप्रेटर किसी छोटी भाषा के हर नियम को उसकी अपनी क्लास देता है, ताकि उस भाषा का एक वाक्य ऑब्जेक्ट का एक ट्री बन जाए: एक [एब्स्ट्रैक्ट सिंटैक्स ट्री](https://en.wikipedia.org/wiki/Abstract_syntax_tree)। हर नोड जानता है कि किसी कॉन्टेक्स्ट के विरुद्ध स्वयं का मूल्यांकन कैसे करना है, और जड़ का मूल्यांकन पूरे वाक्य का मूल्यांकन करता है। यह पात्रता नियम, सर्च फ़िल्टर और मूल्य निर्धारण सूत्र जैसी सरल, स्थिर भाषाओं के लिए उपयुक्त है, जहाँ आप चाहते हैं कि गैर-प्रोग्रामर या कॉन्फ़िगरेशन ऐसा लॉजिक व्यक्त करें जिसे फिर आपका कोड चलाए।

## उद्देश्य

किसी भाषा के लिए, उसके व्याकरण का एक निरूपण परिभाषित करना, साथ में एक इंटरप्रेटर जो उस भाषा के वाक्यों की व्याख्या करने के लिए उस निरूपण का उपयोग करता है। यह [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) पुस्तक की परिभाषा है। रोज़मर्रा की भाषा में: जब कोई समस्या बार-बार “उन्हीं कुछ शर्तों के संयोजन” के रूप में लौटती है, तो उन संयोजनों के लिए एक छोटी भाषा लिखें और ऑब्जेक्ट के एक ट्री को उसका मूल्यांकन करने दें।

## समस्या

किसी ऑनलाइन दुकान के प्रमोशन इंजन पर विचार करें। मार्केटिंग हर हफ़्ते कई अभियान शुरू करती है, जिनमें से हर एक का अपना पात्रता नियम होता है:

- सबटोटल कम से कम $50 होने और गंतव्य Alaska या Hawaii न होने पर मुफ़्त शिपिंग।
- गोल्ड-टियर ग्राहकों के लिए, या पहला ऑर्डर देने वाले किसी के लिए भी 15% छूट।
- जब कार्ट में एक विशिष्ट SKU हो और ऑर्डर मोबाइल ऐप से दिया जाए, तो ख़रीद के साथ एक उपहार।

पहले कुछ नियम TypeScript फ़ंक्शन के रूप में लिखे गए। हर नए अभियान का मतलब था इंजीनियरिंग के लिए एक टिकट, एक कोड रिव्यू और एक डिप्लॉय। मार्केटिंग ने एक फ़ॉर्म माँगा जहाँ वे शर्तें चुन सकें, और इंजीनियरिंग ने अभियान टेबल पर बूलियन फ़्लैग के एक बढ़ते सेट से जवाब दिया: `requiresGoldTier`, `minSubtotalCents`, `excludeRegions`, `firstOrderOnly`। हर नए संयोजन (“गोल्ड टियर *या* पहला ऑर्डर”) को एक और फ़्लैग या कोड में एक विशेष मामला चाहिए था, क्योंकि सपाट फ़्लैग केवल “और” व्यक्त करते हैं। एक साल के भीतर पात्रता जाँच बीस नलेबल कॉलम पढ़ने वाला 200 पंक्तियों का एक फ़ंक्शन बन गई, और कोई भी इसे चलाए बिना नहीं बता सकता था कि किसी अभियान की वास्तव में क्या आवश्यकता है।

मार्केटिंग को एक ऐसा तरीका चाहिए जिससे वह इस तरह की शर्त लिख सके, उसे अभियान के साथ संग्रहीत कर सके, और सिस्टम उसका मूल्यांकन करे:

```text
cart.subtotalCents >= 5000 and (customer.tier == "gold" or customer.firstOrder == true)
  and not shipping.region == "AK-HI"
```

यह एक छोटी [डोमेन-विशिष्ट भाषा](https://en.wikipedia.org/wiki/Domain-specific_language) में एक वाक्य है। इंटरप्रेटर पैटर्न इसे चलाने का सबसे सीधा तरीका है।

## संदर्भ और प्रभावी कारक

- **वही बिल्डिंग ब्लॉक अंतहीन रूप से फिर से जुड़ते हैं।** “और”, “या” और “नहीं” से जुड़ी तुलनाएँ अधिकांश नियमों को कवर करती हैं, लेकिन संयोजन असीमित हैं।
- **नियम कोड से तेज़ी से बदलते हैं।** उन्हें डेटा में रहना चाहिए और डिप्लॉय के बिना बदलना चाहिए।
- **नियम समझाने योग्य होने चाहिए।** सपोर्ट और मार्केटिंग को किसी नियम को वापस पढ़ना और यह देखना पड़ता है कि कोई ऑर्डर योग्य क्यों हुआ या क्यों नहीं।
- **व्याकरण छोटा और स्थिर है।** मुट्ठी भर नोड टाइप, जिनके ज़्यादा बढ़ने की संभावना नहीं।
- **प्रदर्शन पहली चिंता नहीं है।** नियम हर चेकआउट पर एक बार चलते हैं, प्रति सेकंड लाखों बार नहीं।
- **भाषाएँ बढ़ने की प्रवृत्ति रखती हैं।** हर छोटी भाषा वेरिएबल, फ़ंक्शन और लूप से बस एक फ़ीचर रिक्वेस्ट दूर है। उसी रास्ते पर अनजाने में एक प्रोग्रामिंग भाषा बन जाती है।

## समाधान

व्याकरण लिखें, फिर हर व्याकरण नियम के लिए एक क्लास बनाएँ। टर्मिनल नियम (पत्तियाँ, जैसे एक लिटरल वैल्यू या एक अकेली तुलना) टर्मिनल एक्सप्रेशन क्लासें बनते हैं। दूसरे नियमों से बने नियम (जैसे “और”, “या”, “नहीं”) नॉनटर्मिनल एक्सप्रेशन क्लासें बनते हैं जो अपने चाइल्ड रखती हैं। ये सभी `interpret(context)` मेथड वाला एक इंटरफ़ेस लागू करती हैं। एक नॉनटर्मिनल अपने चाइल्ड का मूल्यांकन करता है और परिणामों को जोड़ता है; एक टर्मिनल सीधे कॉन्टेक्स्ट को देखता है।

प्रतिभागी हैं:

- **एब्स्ट्रैक्ट एक्सप्रेशन**: साझा इंटरफ़ेस, जैसे `interpret(facts)` वाला `RuleExpression`।
- **टर्मिनल एक्सप्रेशन**: ट्री की एक पत्ती, जैसे `Comparison`।
- **नॉनटर्मिनल एक्सप्रेशन**: हर संयुक्त व्याकरण नियम के लिए एक, जैसे `And`, `Or` और `Not`।
- **कॉन्टेक्स्ट**: वह जानकारी जिसकी इंटरप्रेटर को मूल्यांकन के समय ज़रूरत होती है, जैसे मौजूदा कार्ट और ग्राहक के बारे में तथ्य।
- **क्लाइंट**: ट्री बनाता है (सीधे या एक पार्सर से) और उसकी जड़ पर `interpret` कॉल करता है।

ध्यान दें कि एक्सप्रेशन का ट्री एक [कंपोज़िट](../कंपोज़िट/) है। इंटरप्रेटर व्याकरण पर लागू किया गया कंपोज़िट है, जिसमें ऑपरेशन मूल्यांकन है। यह भी ध्यान दें कि पैटर्न क्या छोड़ देता है: GoF पुस्तक साफ़ कहती है कि यह पार्सिंग को संबोधित नहीं करता। टेक्स्ट को ट्री में बदलना एक अलग काम है, जो हाथ से लिखे [रिकर्सिव डिसेंट पार्सर](https://en.wikipedia.org/wiki/Recursive_descent_parser), किसी पार्सर जनरेटर, या [पार्सर कॉम्बिनेटर](../पार्सर-कॉम्बिनेटर/) से किया जाता है। आप टेक्स्ट को पूरी तरह छोड़कर किसी UI या JSON से भी ट्री बना सकते हैं।

## संरचना

```mermaid
classDiagram
    class Client
    class Facts {
        <<context>>
    }
    class RuleExpression {
        <<interface>>
        +interpret(facts) boolean
        +toString() string
    }
    class Comparison {
        +field: string
        +op: Operator
        +value: Value
    }
    class And {
        +left: RuleExpression
        +right: RuleExpression
    }
    class Or {
        +left: RuleExpression
        +right: RuleExpression
    }
    class Not {
        +operand: RuleExpression
    }
    Client --> RuleExpression : builds and evaluates
    Client ..> Facts : supplies
    RuleExpression <|.. Comparison
    RuleExpression <|.. And
    RuleExpression <|.. Or
    RuleExpression <|.. Not
    And o--> RuleExpression
    Or o--> RuleExpression
    Not o--> RuleExpression
```

क्लाइंट एक ट्री बनाता है जिसके भीतरी नोड `And`, `Or` और `Not` हैं और जिसकी पत्तियाँ `Comparison` नोड हैं, फिर तथ्यों के एक सेट के साथ जड़ पर `interpret` कॉल करता है। हर भीतरी नोड अपने चाइल्ड का मूल्यांकन करता है और उनके उत्तरों को जोड़ता है; हर पत्ती एक तथ्य पढ़ती है और उसकी तुलना एक लिटरल से करती है। ट्री का आकार व्याकरण का प्रतिबिंब है।

## उदाहरण

व्याकरण, अनौपचारिक रूप से:

```text
rule       := or
or         := and ("or" and)*
and        := unary ("and" unary)*
unary      := "not" unary | "(" rule ")" | comparison
comparison := field operator literal
operator   := "==" | "!=" | ">=" | "<=" | ">" | "<"
literal    := number | "quoted string" | true | false
```

मूल्यांकन के समय मायने रखने वाले हर नियम के लिए एक क्लास:

```typescript
type Value = number | string | boolean;
type Facts = Readonly<Record<string, Value>>;

const OPERATORS = ["==", "!=", ">=", "<=", ">", "<"] as const;
type Operator = (typeof OPERATORS)[number];
const isOperator = (s: string): s is Operator => (OPERATORS as readonly string[]).includes(s);

interface RuleExpression {
  interpret(facts: Facts): boolean;
  toString(): string;
}

function order(a: Value, b: Value): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "string" && typeof b === "string") return a.localeCompare(b);
  throw new TypeError(`cannot order ${typeof a} against ${typeof b}`);
}

class Comparison implements RuleExpression {
  constructor(readonly field: string, readonly op: Operator, readonly value: Value) {}

  interpret(facts: Facts): boolean {
    const actual = facts[this.field];
    if (actual === undefined) throw new Error(`unknown field: ${this.field}`);
    switch (this.op) {
      case "==": return actual === this.value;
      case "!=": return actual !== this.value;
      case ">=": return order(actual, this.value) >= 0;
      case "<=": return order(actual, this.value) <= 0;
      case ">":  return order(actual, this.value) > 0;
      case "<":  return order(actual, this.value) < 0;
    }
  }

  toString(): string {
    return `${this.field} ${this.op} ${JSON.stringify(this.value)}`;
  }
}

class And implements RuleExpression {
  constructor(readonly left: RuleExpression, readonly right: RuleExpression) {}
  interpret(facts: Facts): boolean { return this.left.interpret(facts) && this.right.interpret(facts); }
  toString(): string { return `(${this.left} and ${this.right})`; }
}

class Or implements RuleExpression {
  constructor(readonly left: RuleExpression, readonly right: RuleExpression) {}
  interpret(facts: Facts): boolean { return this.left.interpret(facts) || this.right.interpret(facts); }
  toString(): string { return `(${this.left} or ${this.right})`; }
}

class Not implements RuleExpression {
  constructor(readonly operand: RuleExpression) {}
  interpret(facts: Facts): boolean { return !this.operand.interpret(facts); }
  toString(): string { return `not ${this.operand}`; }
}
```

बस यही पूरा पैटर्न है। आप अभी से कोड में एक नियम बना और चला सकते हैं:

```typescript
const freeShipping = new And(
  new Comparison("cart.subtotalCents", ">=", 5_000),
  new Not(new Comparison("shipping.region", "==", "AK-HI")),
);

freeShipping.interpret({ "cart.subtotalCents": 6_400, "shipping.region": "CONTIGUOUS" }); // true
```

नियमों को टेक्स्ट के रूप में संग्रहीत करने के लिए, एक पार्सर जोड़ें। यह पैटर्न का हिस्सा नहीं है, लेकिन एक छोटा रिकर्सिव डिसेंट पार्सर पंक्ति-दर-पंक्ति व्याकरण का प्रतिबिंब होता है:

```typescript
type Token =
  | { kind: "number"; value: number }
  | { kind: "string"; value: string }
  | { kind: "word"; value: string }
  | { kind: "symbol"; value: string };

function tokenize(source: string): Token[] {
  const pattern = /\s*(?:(\d+(?:\.\d+)?)|"([^"]*)"|([A-Za-z_][\w.]*)|(==|!=|>=|<=|>|<|\(|\)))/y;
  const tokens: Token[] = [];
  while (pattern.lastIndex < source.length && /\S/.test(source.slice(pattern.lastIndex))) {
    const start = pattern.lastIndex;
    const m = pattern.exec(source);
    if (!m) throw new SyntaxError(`unexpected input at ${start}: "${source.slice(start, start + 12)}"`);
    if (m[1] !== undefined) tokens.push({ kind: "number", value: Number(m[1]) });
    else if (m[2] !== undefined) tokens.push({ kind: "string", value: m[2] });
    else if (m[3] !== undefined) tokens.push({ kind: "word", value: m[3] });
    else tokens.push({ kind: "symbol", value: m[4]! });
  }
  return tokens;
}

class RuleParser {
  private pos = 0;
  private constructor(private readonly tokens: Token[]) {}

  static parse(source: string): RuleExpression {
    const parser = new RuleParser(tokenize(source));
    const rule = parser.or();
    const extra = parser.tokens[parser.pos];
    if (extra) throw new SyntaxError(`unexpected "${extra.value}"`);
    return rule;
  }

  private next(): Token {
    const token = this.tokens[this.pos++];
    if (!token) throw new SyntaxError("unexpected end of rule");
    return token;
  }

  private accept(text: string): boolean {
    const token = this.tokens[this.pos];
    if (token && (token.kind === "word" || token.kind === "symbol") && token.value === text) {
      this.pos++;
      return true;
    }
    return false;
  }

  private or(): RuleExpression {
    let left = this.and();
    while (this.accept("or")) left = new Or(left, this.and());
    return left;
  }

  private and(): RuleExpression {
    let left = this.unary();
    while (this.accept("and")) left = new And(left, this.unary());
    return left;
  }

  private unary(): RuleExpression {
    if (this.accept("not")) return new Not(this.unary());
    if (this.accept("(")) {
      const inner = this.or();
      if (!this.accept(")")) throw new SyntaxError("expected )");
      return inner;
    }
    return this.comparison();
  }

  private comparison(): RuleExpression {
    const field = this.next();
    if (field.kind !== "word") throw new SyntaxError(`expected a field name, got "${field.value}"`);
    const op = this.next();
    if (op.kind !== "symbol" || !isOperator(op.value)) throw new SyntaxError(`expected an operator after ${field.value}`);
    const literal = this.next();
    if (literal.kind === "number" || literal.kind === "string") return new Comparison(field.value, op.value, literal.value);
    if (literal.kind === "word" && (literal.value === "true" || literal.value === "false")) {
      return new Comparison(field.value, op.value, literal.value === "true");
    }
    throw new SyntaxError(`expected a literal after ${field.value} ${op.value}`);
  }
}
```

प्रमोशन सर्विस अब डेटाबेस से नियम लोड करती है, उन्हें एक बार पार्स करती है, और हर चेकआउट पर उनका मूल्यांकन करती है:

```typescript
interface Campaign { id: string; name: string; rule: RuleExpression }

const campaigns: Campaign[] = [
  { id: "ship50", name: "Free shipping over $50",
    rule: RuleParser.parse('cart.subtotalCents >= 5000 and not shipping.region == "AK-HI"') },
  { id: "gold15", name: "15% off for gold or first order",
    rule: RuleParser.parse('customer.tier == "gold" or customer.firstOrder == true') },
];

const facts: Facts = {
  "cart.subtotalCents": 4_200,
  "customer.tier": "silver",
  "customer.firstOrder": true,
  "shipping.region": "CONTIGUOUS",
};

for (const c of campaigns) {
  console.log(`${c.name}: ${c.rule.interpret(facts)} because ${c.rule}`);
}
// Free shipping over $50: false because (cart.subtotalCents >= 5000 and not shipping.region == "AK-HI")
// 15% off for gold or first order: true because (customer.tier == "gold" or customer.firstOrder == true)
```

ट्री स्वयं को एक सामान्यीकृत रूप में वापस प्रिंट करता है, जो सपोर्ट स्टाफ़ को हर नियम का एक सटीक, पठनीय कथन देता है। चेकआउट के बजाय सहेजने के समय विकृत नियमों को अस्वीकार करना एडमिन एंडपॉइंट में एक `RuleParser.parse` कॉल भर है।

## कब उपयोग करें

- एक बार-बार आने वाली समस्या को एक सरल भाषा के वाक्यों के रूप में व्यक्त किया जा सकता है: पात्रता नियम, अलर्ट शर्तें, पहुँच नीतियाँ, सर्च फ़िल्टर, फ़ीचर-फ़्लैग लक्ष्यीकरण, मूल्य निर्धारण सूत्र।
- व्याकरण छोटा है (एक दर्जन या उससे कम नोड टाइप) और आप उम्मीद करते हैं कि वह ऐसा ही रहेगा।
- लॉजिक को डेटा में रहना चाहिए ताकि वह डिप्लॉय के बिना बदल सके, गैर-डेवलपर द्वारा लिखा जा सके, या हर टेनेंट के लिए अलग हो सके।
- आपको नियमों को चलाने के साथ-साथ उनका निरीक्षण, व्याख्या या रूपांतरण करना है, जिसका समर्थन ऑब्जेक्ट का एक ट्री करता है और एक कंपाइल किया गया फ़ंक्शन नहीं करता।
- दक्षता गौण चिंता है, या नियमों का मूल्यांकन इतना कम होता है कि ट्री पर चलना काफ़ी तेज़ है।

## कब उपयोग न करें

- व्याकरण बड़ा है या तेज़ी से बढ़ रहा है। हर नियम के लिए एक क्लास असंभाल्य हो जाती है; एक पार्सर जनरेटर, एक मौजूदा एक्सप्रेशन भाषा, या एक एम्बेडेड स्क्रिप्टिंग रनटाइम का उपयोग करें।
- किसी हॉट पाथ में प्रदर्शन मायने रखता है। क्लोज़र, बाइटकोड या नेटिव कोड में कंपाइल करने की तुलना में ट्री पर चलना धीमा है।
- “भाषा” वास्तव में बस कुछ बूलियन विकल्प है। फ़्लैग या कोड में जोड़ी गई एक [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/) अधिक सरल हैं।
- आपको ट्री पर कई अलग-अलग ऑपरेशन चाहिए (मूल्यांकन, टाइप-जाँच, ऑप्टिमाइज़, सुंदर प्रिंट, SQL में अनुवाद)। हर ऑपरेशन को हर नोड क्लास पर रखने से हर ऑपरेशन पूरे पदानुक्रम में बिखर जाता है; इसके बजाय [विज़िटर](../विज़िटर/) या संपूर्ण पैटर्न मैचिंग वाले [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/) का उपयोग करें।
- एक परिपक्व रूल्स या एक्सप्रेशन इंजन पहले से फ़िट बैठता है। अपना बनाना एक सामान्य-उद्देश्य [रूल्स इंजन](../रूल्स-इंजन/) या एक [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/) की ओर खिसकने लगता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर व्याकरण नियम एक छोटी क्लास है, पढ़ने और टेस्ट करने में आसान | बड़े व्याकरण क्लासों का विस्फोट पैदा करते हैं जिन्हें बनाए रखना कठिन है |
| नए एक्सप्रेशन टाइप एक नई क्लास लिखकर जोड़े जाते हैं | नए ऑपरेशन के लिए हर क्लास को छूना पड़ता है (एक्सप्रेशन समस्या) |
| नियम डेटा में रहते हैं, डिप्लॉय के बिना बदलते हैं, और इंजीनियरिंग के बाहर लिखे जा सकते हैं | ट्री पर चलकर मूल्यांकन कंपाइल किए गए कोड की तुलना में धीमा है |
| ट्री को प्रिंट, निरीक्षित, समझाया और रूपांतरित किया जा सकता है | अब आप एक भाषा के मालिक हैं: एरर संदेश, वर्ज़निंग, दस्तावेज़ और टूलिंग |
| कंपोज़िट, विज़िटर और फ़्लाईवेट के साथ स्वाभाविक रूप से जुड़ता है | उपयोगकर्ता और अधिक शक्ति माँगेंगे, और हर जोड़ भाषा के बारे में तर्क करना कठिन बनाता है |

केंद्रीय तनाव अभिव्यक्ति शक्ति और स्वामित्व की लागत के बीच है। तीन कॉम्बिनेटर वाली एक छोटी भाषा एक उपहार है: नियम डेटा बन जाते हैं, डेटा समझाने योग्य बन जाता है, और मूल्यांकनकर्ता एक स्क्रीन पर आ जाता है। उसके बाद जोड़ी गई हर सुविधा (वेरिएबल, अंकगणित, फ़ंक्शन, लूप) भाषा को अधिक सक्षम बनाती है और आपको एक ऐसी प्रोग्रामिंग भाषा बनाए रखने के क़रीब ले जाती है जिसके पास असली भाषाओं वाली कोई टूलिंग नहीं। व्याकरण को जानबूझकर छोटा रखें, और जब वह छोटा न रहे, तो एक असली पार्सर और मूल्यांकनकर्ता, या एक स्थापित एक्सप्रेशन भाषा पर स्विच करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पार्सिंग को इंटरप्रेटिंग से अलग करें।** पैटर्न तब शुरू होता है जब आपके पास एक ट्री हो। पार्सर को उसके अपने मॉड्यूल में रखें ताकि आप JSON या किसी रूल-बिल्डर UI से भी ट्री बना सकें।
- **एक बार पार्स करें, कई बार मूल्यांकन करें।** नियमों को सहेजते या लोड करते समय पार्स और सत्यापित करें, और ट्री को कैश करें। सहेजने के समय खराब नियमों को अस्वीकार करना आपको चेकआउट के समय के आश्चर्यों से बचाता है।
- **जहाँ संभव हो, कॉन्टेक्स्ट को स्पष्ट और टाइप किया हुआ बनाएँ।** गायब फ़ील्ड को चुपचाप `undefined` से तुलना करने के बजाय ज़ोर से विफल होना चाहिए, जैसा `Comparison` करता है। संदर्भित फ़ील्ड नामों को सहेजने के समय एक ज्ञात स्कीमा के विरुद्ध सत्यापित करें।
- **शॉर्ट-सर्किट करें।** ऊपर `And` और `Or` JavaScript के `&&` और `||` का उपयोग करते हैं, इसलिए दाहिना हिस्सा केवल ज़रूरत पड़ने पर चलता है। यह तब मायने रखता है जब पत्तियाँ महँगी हों।
- **अधिक ऑपरेशन की योजना बनाएँ।** [एक्सप्रेशन समस्या](https://en.wikipedia.org/wiki/Expression_problem) जल्दी काटती है: `fields()`, `toSql()` या `explain()` जोड़ने का मतलब है हर क्लास को संपादित करना। अगर आप कई ऑपरेशन की उम्मीद करते हैं, तो नोड्स को एक डिस्क्रिमिनेटेड यूनियन के रूप में मॉडल करें और हर ऑपरेशन को संपूर्ण `switch` वाले एक फ़ंक्शन के रूप में लिखें, या विज़िटर का उपयोग करें।
- **टर्मिनल नोड साझा करें।** समान पत्तियों को [फ़्लाईवेट](../फ़्लाईवेट/) का उपयोग करके ट्री के बीच साझा किया जा सकता है, जिसका सुझाव GoF पुस्तक टर्मिनल प्रतीकों के लिए देती है।
- **जब ट्री पर चलना धीमा हो जाए तो कंपाइल करें।** एक सामान्य अगला क़दम ट्री को एक बार क्लोज़र के ट्री में बदलना और फिर हर रिक्वेस्ट पर क्लोज़र को कॉल करना है। संरचना वही रहती है; हर कॉल का डिस्पैच गायब हो जाता है।
- **दुरुपयोग से बचाव करें।** अगर अविश्वसनीय उपयोगकर्ता नियम लिखते हैं, तो गहराई से नेस्टेड एक्सप्रेशन से होने वाले डिनायल ऑफ़ सर्विस को रोकने के लिए गहराई और आकार सीमित करें।

## ज्ञात उपयोग

- Spring Expression Language (SpEL) एक्सप्रेशन को नोड ऑब्जेक्ट के एक एब्स्ट्रैक्ट सिंटैक्स ट्री में पार्स करती है और एक इवैल्युएशन कॉन्टेक्स्ट के विरुद्ध उनका मूल्यांकन करती है।
- ट्री पर चलने वाले इंटरप्रेटर, जैसे Robert Nystrom की *Crafting Interpreters* में बनाया गया jlox इंटरप्रेटर, प्रोग्राम का मूल्यांकन एक्सप्रेशन और स्टेटमेंट ऑब्जेक्ट के ट्री के रूप में करते हैं।
- Java का `java.util.regex.Pattern` एक रेगुलर एक्सप्रेशन को आंतरिक नोड ऑब्जेक्ट के एक ग्राफ़ में कंपाइल करता है जो इनपुट से मिलान करते हैं।
- JsonLogic बूलियन और अंकगणितीय नियमों को नेस्टेड JSON ऑब्जेक्ट के रूप में दर्शाता है और रिकर्सिव रूप से उनका मूल्यांकन करता है, जो उसी विचार का केवल-डेटा रूप है।
- Design Patterns पुस्तक Smalltalk कंपाइलर और फ़ाइल फ़ॉर्मेट विवरणों की व्याख्या करने वाले SPECTalk टूल का हवाला देती है।

## संबंधित पैटर्न

- [कंपोज़िट](../कंपोज़िट/): एक्सप्रेशन ट्री एक कंपोज़िट है; इंटरप्रेटर उसमें एक व्याकरण और एक मूल्यांकन ऑपरेशन जोड़ता है।
- [विज़िटर](../विज़िटर/): ऑपरेशन को नोड क्लासों से बाहर ले जाता है, ताकि आप हर नोड को संपादित किए बिना मूल्यांकन, प्रिंटिंग और जाँच जोड़ सकें।
- [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/): कोड में बिज़नेस प्रेडिकेट को और, या और नहीं से जोड़ती है; इंटरप्रेटर एक ऐसी भाषा जोड़ता है जिसे आप संग्रहीत और पार्स कर सकते हैं।
- [रूल्स इंजन](../रूल्स-इंजन/): कई नियमों को प्रबंधित और निष्पादित करने के लिए एक पूर्ण सिस्टम; इंटरप्रेटर अक्सर उसका मूल्यांकन केंद्र होता है।
- [पार्सर कॉम्बिनेटर](../पार्सर-कॉम्बिनेटर/): उस पार्सर को बनाने का एक तरीका जो वह ट्री बनाता है जिसका इंटरप्रेटर मूल्यांकन करता है।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): उसी ट्री का फ़ंक्शनल निरूपण, जो ऑपरेशन जोड़ना आसान और नोड टाइप जोड़ना कठिन बनाता है।
- [फ़्लाईवेट](../फ़्लाईवेट/): मेमोरी बचाने के लिए ट्री के बीच समान टर्मिनल नोड साझा करता है।
- [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/): मानदंड ऑब्जेक्ट का एक ट्री जिसकी व्याख्या मेमोरी में मूल्यांकन के बजाय SQL में की जाती है।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Interpreter की मूल कैटलॉग प्रविष्टि।
- Martin Fowler और Rebecca Parsons, *Domain-Specific Languages*, Addison-Wesley, 2010। सिमैंटिक मॉडल, पार्सिंग रणनीतियों, और यह कि कब एक आंतरिक या बाहरी DSL सार्थक है, को कवर करती है। <https://martinfowler.com/books/dsl.html>
- Robert Nystrom, *Crafting Interpreters*, Genever Benning, 2021। ट्री पर चलने वाला इंटरप्रेटर, और फिर एक बाइटकोड इंटरप्रेटर बनाने का पूरा विवरण। <https://craftinginterpreters.com/>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Replace Implicit Language with Interpreter” देखें।
- Eric Evans और Martin Fowler, “Specifications”, बिज़नेस प्रेडिकेट को जोड़ने पर एक पेपर, जो छोटी नियम भाषाओं से गहराई से संबंधित है।
- Alfred V. Aho, Monica S. Lam, Ravi Sethi और Jeffrey D. Ullman, *Compilers: Principles, Techniques, and Tools*, दूसरा संस्करण, Addison-Wesley, 2006। व्याकरण, पार्सिंग और सिंटैक्स ट्री पर मानक पाठ्यपुस्तक।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। बचे हुए पैटर्न वाले परिशिष्ट में Interpreter को कवर करती है।
- Wikipedia, “Interpreter pattern”। <https://en.wikipedia.org/wiki/Interpreter_pattern>
