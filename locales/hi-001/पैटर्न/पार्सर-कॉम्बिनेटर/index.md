---
title: पार्सर कॉम्बिनेटर
slug: पार्सर-कॉम्बिनेटर
category: functional
kind: pattern
summary: parsers को साधारण मानों के रूप में बनाएँ और उच्च-क्रम फ़ंक्शनों से छोटे parsers को बड़े में संयोजित करें, ताकि grammar सीधे host भाषा में लिखा जाए।
aliases:
  - पार्सर कॉम्बिनेटर
  - संयोजक पार्सिंग
  - मोनाडिक पार्सर
  - Parser Combinator
  - Combinator Parsing
  - Monadic Parser
tags:
  - parsing
  - higher-order-functions
  - domain-specific-languages
  - composition
related:
  - इंटरप्रेटर
  - पार्स-करें-वैलिडेट-नहीं
  - मोनाड
  - एप्लिकेटिव-फ़ंक्टर
  - फ़ंक्शन-कंपोज़िशन
  - हायर-ऑर्डर-फ़ंक्शन
  - बीजगणितीय-डेटा-टाइप
  - स्मार्ट-कंस्ट्रक्टर
---
# पार्सर कॉम्बिनेटर

## सारांश

एक parser combinator library एक parser को इनपुट से “एक परिणाम और शेष इनपुट, या एक विफलता” तक एक फ़ंक्शन के रूप में दर्शाती है। छोटे parsers एकल tokens पहचानते हैं, और `seq`, `alt`, `many`, और `map` जैसे combinators उन्हें पूरी भाषाओं के parsers में चिपकाते हैं। grammar आपकी host भाषा में साधारण कोड बन जाता है: typed, टेस्ट योग्य, refactor योग्य, और बिना किसी अलग generator चरण के।

## अन्य नाम

संयोजक पार्सिंग (combinator parsing), मोनाडिक पार्सर (monadic parser; क्योंकि सामान्य parser type एक [monad](https://en.wikipedia.org/wiki/Monad_(functional_programming)) बनाता है)। libraries अक्सर इसे प्रभावशाली Haskell library Parsec के नाम पर “parsec-शैली” parsing कहती हैं।

## उद्देश्य

डेवलपरों को छोटे, स्वतंत्र रूप से टेस्ट योग्य parsers संयोजित करके एक छोटी या मध्यम भाषा के लिए एक parser लिखने दें, ताकि कोड grammar को प्रतिबिंबित करे और सीधे typed परिणाम उत्पन्न करे।

## समस्या

एक ऑनलाइन स्टोर के orders dashboard में एक खोज box है। support कर्मचारी `status:paid amount>=100 -customer:"ACME Ltd"` जैसी queries type करना चाहते हैं। पहला कार्यान्वयन spaces पर और फिर colons पर बाँटता है। यह spaces वाले उद्धृत नामों पर टूटता है, `>=` व्यक्त नहीं कर सकता, `amout>100` जैसी टंकण त्रुटियों को चुपचाप अनदेखा करता है, और हर समस्या को “invalid query” के रूप में रिपोर्ट करता है। एक दूसरा प्रयास एक बड़ा regular expression उपयोग करता है। यह quotes संभालता है लेकिन अपठनीय है, और कोई finance टीम द्वारा माँगा गया `created:2026-03-01..2026-03-31` श्रेणी syntax जोड़ने की हिम्मत नहीं करता।

ANTLR या yacc जैसा एक parser generator grammar संभाल लेगा, लेकिन यह एक build चरण, sync में रखने के लिए उत्पन्न कोड, सीखने के लिए एक अलग grammar भाषा, और एक runtime library लाता है, सब एक web app के अंदर एक दस-नियम grammar के लिए। एक हाथ से लिखा [recursive descent parser](https://en.wikipedia.org/wiki/Recursive_descent_parser) एक उचित विकल्प है, लेकिन हर नियम वही काम फिर से लागू करता है: स्थिति ट्रैक करना, विकल्प आज़माना, backtrack करना, त्रुटियाँ एकत्र करना, whitespace छोड़ना।

आप जो चाहते हैं वह एक grammar की स्पष्टता, सादे कोड की सुविधा, और typed आउटपुट है, generator के बिना।

## संदर्भ और प्रभावी कारक

- **भाषा छोटी लेकिन वास्तविक है।** खोज queries, कॉन्फ़िगरेशन snippets, शेड्यूल expressions, इकाई-annotated मात्राएँ, और log formats सभी को `split` से परे संरचना चाहिए।
- **grammars बढ़ते हैं।** नए ऑपरेटर और syntax समय के साथ आते हैं; parser को बदलने में आसान रहना होगा।
- **त्रुटि संदेश मायने रखते हैं।** उपयोगकर्ताओं को जानना चाहिए कि इनपुट कहाँ ग़लत हुआ और क्या अपेक्षित था।
- **types बहने चाहिए।** parser का आउटपुट एक typed [abstract syntax tree](https://en.wikipedia.org/wiki/Abstract_syntax_tree) या domain object होना चाहिए, ढीली strings नहीं।
- **tooling लागत।** एक अलग grammar file और code generator build जटिलता जोड़ते हैं जो शायद स्वयं की भरपाई न करे।
- **प्रदर्शन आमतौर पर गौण है,** लेकिन हमेशा नहीं: बहुत बड़े इनपुट या गर्म पथ उत्पन्न या हाथ से tuned parsers को प्राथमिकता देते हैं।

## समाधान

एक parser type परिभाषित करें, एक फ़ंक्शन जो इनपुट और एक स्थिति लेता है और या तो एक सफलता (एक मान और नई स्थिति) या एक विफलता (स्थिति और क्या अपेक्षित था) लौटाता है। फिर दो प्रकार के निर्माण खंड दें:

- **आदिम parsers**: `literal(">=")`, `regex(/[a-z]+/)`, `eof`। हर एक इनपुट का एक छोटा टुकड़ा पहचानता है।
- **Combinators**: [higher-order functions](https://en.wikipedia.org/wiki/Higher-order_function) जो parsers लेते हैं और नए parsers लौटाते हैं। `seq(a, b, c)` parsers को क्रम में चलाता है और परिणामों का एक tuple लौटाता है। `alt(a, b)` विकल्प आज़माता है। `many(p)` दोहराता है। `optional(p)` कुछ वैकल्पिक बनाता है। `map(p, f)` एक परिणाम रूपांतरित करता है। `lazy(() => p)` recursive grammars की अनुमति देता है।

क्योंकि हर combinator एक parser लौटाता है, आप मध्यवर्ती parsers को नाम दे सकते हैं, उन्हें अकेले टेस्ट कर सकते हैं, और उनका पुनः उपयोग कर सकते हैं, ठीक जैसे आप फ़ंक्शनों के साथ करते। grammar के नियम आपके कोड में स्थिरांक बनते हैं।

दृष्टिकोण फ़ंक्शनल प्रोग्रामिंग समुदाय में विकसित हुआ। फ़िलिप वैडलर के 1985 के शोध-पत्र “How to Replace Failure by a List of Successes” ने परिणामों-की-सूची प्रतिनिधित्व पेश किया, हटन और मेयर के “Monadic Parser Combinators” (1996) ने दिखाया कि monads library को कैसे व्यवस्थित करते हैं, और Parsec (2001) ने अच्छे त्रुटि संदेशों और पूर्वानुमेय प्रदर्शन के साथ तकनीक को व्यावहारिक बनाया।

प्रतिभागी हैं:

- **Parser type**: फ़ंक्शन type और उसका परिणाम type।
- **आदिम**: literals, character classes, और इनपुट के अंत के लिए parsers।
- **Combinators**: अनुक्रमण, चुनाव, पुनरावृत्ति, रूपांतरण, और recursion।
- **Grammar**: ऊपर से बने domain parsers, जैसे `term` और `query`।
- **Runner**: एक शीर्ष-स्तरीय फ़ंक्शन जो पूरे इनपुट पर grammar चलाता है और त्रुटियों को format करता है।

## संरचना

```mermaid
flowchart TB
    Query["query = seq(ws, many(token(term)), eof)"] --> Term
    Term["term = seq(optional('-'), field, op, value)"] --> Field["field = regex(identifier)"]
    Term --> Op["op = alt('>=', '<=', '>', '<', ':')"]
    Term --> Value["value = alt(quoted, number, word)"]
    Value --> Quoted["quoted = regex(string literal)"]
    Value --> Number["number = regex(digits)"]
    Value --> Word["word = regex(non-space)"]
```

parsers का पेड़ grammar को प्रतिबिंबित करता है। पत्तियाँ आदिम parsers हैं; भीतरी nodes combinators हैं जो तय करते हैं कि उनके बच्चों के परिणाम कैसे अनुक्रमित, चुने, या दोहराए जाते हैं। इनपुट पर `query` चलाना पेड़ में नीचे कॉल करता है, और हर parser एक मान और एक नई स्थिति के साथ सफलता, या जो उसने अपेक्षित किया उसके साथ विफलता रिपोर्ट करता है।

## उदाहरण

एक संक्षिप्त combinator core। वास्तविक projects एक library उपयोग करेंगे (ज्ञात उपयोग देखें), लेकिन core को एक बार लिखना दिखाता है कि कोई जादू नहीं है:

```typescript
type Success<T> = { ok: true; value: T; pos: number };
type Failure = { ok: false; pos: number; expected: string[] };
export type Parser<T> = (input: string, pos: number) => Success<T> | Failure;

type ValuesOf<Ps extends readonly Parser<unknown>[]> = { [K in keyof Ps]: Ps[K] extends Parser<infer T> ? T : never };

export const literal = <S extends string>(text: S): Parser<S> => (input, pos) =>
  input.startsWith(text, pos) ? { ok: true, value: text, pos: pos + text.length } : { ok: false, pos, expected: [JSON.stringify(text)] };

export const regex = (re: RegExp, label: string): Parser<string> => {
  const sticky = new RegExp(re.source, re.flags.replace("y", "") + "y");
  return (input, pos) => {
    sticky.lastIndex = pos;
    const m = sticky.exec(input);
    return m ? { ok: true, value: m[0], pos: pos + m[0].length } : { ok: false, pos, expected: [label] };
  };
};

export const eof: Parser<null> = (input, pos) =>
  pos === input.length ? { ok: true, value: null, pos } : { ok: false, pos, expected: ["end of input"] };

export const map = <A, B>(p: Parser<A>, f: (a: A) => B): Parser<B> => (input, pos) => {
  const r = p(input, pos);
  return r.ok ? { ok: true, value: f(r.value), pos: r.pos } : r;
};

export const seq = <Ps extends readonly Parser<unknown>[]>(...parsers: Ps): Parser<ValuesOf<Ps>> => (input, pos) => {
  const values: unknown[] = [];
  let at = pos;
  for (const p of parsers) {
    const r = p(input, at);
    if (!r.ok) return r;
    values.push(r.value);
    at = r.pos;
  }
  return { ok: true, value: values as unknown as ValuesOf<Ps>, pos: at };
};

// Try each alternative from the same position; report the furthest failure.
export const alt = <T>(...parsers: Parser<T>[]): Parser<T> => (input, pos) => {
  let best: Failure = { ok: false, pos, expected: [] };
  for (const p of parsers) {
    const r = p(input, pos);
    if (r.ok) return r;
    if (r.pos > best.pos) best = r;
    else if (r.pos === best.pos) best = { ...best, expected: [...best.expected, ...r.expected] };
  }
  return best;
};

// Repeat until p fails without consuming input; a failure after consuming input is a real error.
export const many = <T>(p: Parser<T>): Parser<T[]> => (input, pos) => {
  const values: T[] = [];
  let at = pos;
  for (;;) {
    const r = p(input, at);
    if (!r.ok) return r.pos > at ? r : { ok: true, value: values, pos: at };
    if (r.pos === at) return { ok: true, value: values, pos: at }; // guard against infinite loops
    values.push(r.value);
    at = r.pos;
  }
};

export const lazy = <T>(thunk: () => Parser<T>): Parser<T> => (input, pos) => thunk()(input, pos);

export const optional = <T>(p: Parser<T>): Parser<T | undefined> => alt<T | undefined>(p, (_input, pos) => ({ ok: true, value: undefined, pos }));
```

खोज grammar, नामित parsers के रूप में लिखा जो लगभग स्वयं grammar की तरह पढ़ते हैं:

```typescript
type Op = ":" | ">=" | "<=" | ">" | "<";
interface Term { negated: boolean; field: string; op: Op; value: string | number }

const ws = regex(/\s*/, "whitespace");
const token = <T>(p: Parser<T>): Parser<T> => map(seq(p, ws), ([value]) => value);

const field = regex(/[a-z][a-z_]*/, "field name");
const op = alt<Op>(literal(">="), literal("<="), literal(">"), literal("<"), literal(":"));
const quoted = map(regex(/"(?:[^"\\]|\\.)*"/, "quoted string"), (s) => JSON.parse(s) as string);
const number = map(regex(/-?\d+(?:\.\d+)?(?=\s|$)/, "number"), Number);
const word = regex(/[^\s"]+/, "value");
const value = alt<string | number>(quoted, number, word);

const term: Parser<Term> = map(
  seq(optional(literal("-")), field, op, value),
  ([minus, f, o, v]) => ({ negated: minus !== undefined, field: f, op: o, value: v }),
);

const query: Parser<Term[]> = map(seq(ws, many(token(term)), eof), ([, terms]) => terms);

export function parseQuery(input: string): { ok: true; terms: Term[] } | { ok: false; message: string } {
  const r = query(input, 0);
  if (r.ok) return { ok: true, terms: r.value };
  const expected = [...new Set(r.expected)].join(", ");
  return { ok: false, message: `${input}\n${" ".repeat(r.pos)}^ expected ${expected} at column ${r.pos + 1}` };
}
```

इसका उपयोग, और typed परिणाम को ऑर्डर्स पर एक filter में बदलना:

```typescript
interface OrderRow { id: string; status: string; customer: string; amountCents: number }

const fieldsOf: Record<string, (o: OrderRow) => string | number> = {
  status: (o) => o.status,
  customer: (o) => o.customer,
  amount: (o) => o.amountCents / 100,
};

function toPredicate(terms: Term[]): (o: OrderRow) => boolean {
  const checks = terms.map((t) => {
    const get = fieldsOf[t.field];
    if (!get) throw new Error(`Unknown field "${t.field}"`);
    const test = (actual: string | number): boolean => {
      switch (t.op) {
        case ":": return String(actual).toLowerCase() === String(t.value).toLowerCase();
        case ">": return actual > t.value;
        case ">=": return actual >= t.value;
        case "<": return actual < t.value;
        case "<=": return actual <= t.value;
      }
    };
    return (o: OrderRow) => test(get(o)) !== t.negated;
  });
  return (o) => checks.every((check) => check(o));
}

const orders: OrderRow[] = [
  { id: "o-1", status: "paid", customer: "ACME Ltd", amountCents: 25_000 },
  { id: "o-2", status: "paid", customer: "Globex", amountCents: 14_000 },
  { id: "o-3", status: "pending", customer: "Initech", amountCents: 90_000 },
];

const parsed = parseQuery('status:paid amount>=100 -customer:"ACME Ltd"');
if (parsed.ok) console.log(orders.filter(toPredicate(parsed.terms)).map((o) => o.id)); // ["o-2"]

const bad = parseQuery("status:paid amount=>100");
if (!bad.ok) console.log(bad.message);
// status:paid amount=>100
//                   ^ expected ">=", "<=", ">", "<", ":" at column 19
```

बाद में तारीख़ श्रेणी syntax जोड़ना `value` में जोड़ा गया एक नया parser (`seq(date, literal(".."), date)`) है। हर टुकड़ा unit टेस्ट किया जा सकता है: `quoted('"a \\"b\\""', 0)` unescaped string और समापन quote के बाद की स्थिति लौटाता है।

## कब उपयोग करें

- आपको एक छोटी से मध्यम भाषा parse करनी है: खोज queries, filter expressions, कॉन्फ़िगरेशन formats, templating syntax, इकाइयाँ और मात्राएँ, शेड्यूल expressions, या एक कस्टम [domain-specific language](https://en.wikipedia.org/wiki/Domain-specific_language)।
- आप चाहते हैं कि parser का आउटपुट typed domain मान हो, और आप चाहते हैं कि grammar उसका उपयोग करने वाले कोड के बगल में रहे।
- grammar अक्सर बदलता है और उन लोगों के लिए पठनीय रहना चाहिए जो parsing विशेषज्ञ नहीं हैं।
- आप हर नियम में त्रुटि tracking हाथ से लिखे बिना अच्छे, स्थिति-जागरूक त्रुटि संदेश चाहते हैं।
- आपकी भाषा में प्रथम-श्रेणी फ़ंक्शन और एक type system है जो parser परिणाम types ले जा सकता है।

## कब उपयोग न करें

- एक regular expression या `split` वास्तव में पर्याप्त है, जैसे एक ज्ञात format से एक version number निकालना।
- एक मानक format के पास पहले से एक परिपक्व parser है: JSON, YAML, CSV, XML, URLs, तारीख़ें। library उपयोग करें।
- grammar बड़ा, अस्पष्ट, या left-recursive है (उदाहरण के लिए, कई precedence स्तरों वाली एक पूर्ण प्रोग्रामिंग भाषा)। एक parser generator या सावधानी से हाथ से लिखा parser स्पष्ट और तेज़ हो सकता है; combinators को left recursion संभालने के लिए अतिरिक्त काम चाहिए।
- throughput महत्वपूर्ण है (बहु-gigabyte logs, line rate पर नेटवर्क protocols)। भोले combinators प्रति चरण आवंटित करते हैं और backtrack करते हैं; एक विशेष, tuned parser पसंद करें।
- टीम को एक grammar विनिर्देश चाहिए जिसे ग़ैर-programmers या दूसरी भाषाएँ साझा करें। एक generator द्वारा उपयोग की गई grammar file एक बेहतर साझा artifact है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| grammar सादा कोड है: typed, refactor योग्य, टुकड़े-टुकड़े टेस्ट योग्य | भोले कार्यान्वयन backtrack और आवंटन करते हैं, इसलिए वे धीमे हो सकते हैं |
| कोई code generator या अलग build चरण नहीं | left-recursive नियम हमेशा के लिए लूप करते हैं जब तक फिर से लिखे या विशेष रूप से समर्थित न हों |
| परिणाम typed मान हैं, बाद में संसाधित करने के लिए strings नहीं | त्रुटि संदेशों को जान-बूझकर डिज़ाइन चाहिए (सबसे दूर विफलता, labels, commit बिंदु) |
| नए combinators और domain-विशिष्ट सहायकों के साथ विस्तार करना आसान | गहराई से nested combinators भ्रामक type त्रुटियाँ उत्पन्न कर सकते हैं |
| छोटे नियम कई grammars में पुनः उपयोग हो सकते हैं | पाठकों को चुनी library की combinator शब्दावली सीखनी होगी |

केंद्रीय तनाव सुविधा और नियंत्रण के बीच है। combinators एक parser को लिखना और बदलना आसान बनाते हैं क्योंकि grammar और कोड एक ही चीज़ हैं। वह सुविधा उन निर्णयों को छिपाती है जिन्हें एक generator या हाथ से लिखा parser स्पष्ट करता: कितना backtracking होता है, त्रुटियाँ कहाँ रिपोर्ट होती हैं, precedence कैसे हल होती है। चुनाव और प्रतिबद्धता के लिए स्पष्ट अर्थविज्ञान वाली एक library चुनें, अपने नियमों को label करें ताकि त्रुटियाँ अच्छी पढ़ें, और बड़े इनपुट पर उपयोग करने से पहले benchmark करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अपने चुनाव अर्थविज्ञान को समझें।** ऊपर का core `alt` में स्वतंत्र रूप से backtrack करता है, काफ़ी हद तक एक [parsing expression grammar](https://en.wikipedia.org/wiki/Parsing_expression_grammar) की तरह। Parsec इसके बजाय एक विकल्प के इनपुट उपभोग करते ही प्रतिबद्ध होता है और backtrack करने के लिए एक स्पष्ट `try` की आवश्यकता करता है, जो बेहतर त्रुटियाँ और प्रदर्शन देता है।
- **विकल्पों को सावधानी से क्रमित करें।** `alt(literal(">"), literal(">="))` कभी `>=` से पूरी तरह मेल नहीं खाएगा, क्योंकि `>` पहले सफल होता है। लंबे tokens पहले रखें, या अलग से tokenize करें।
- **whitespace को एक जगह संभालें।** एक `token` wrapper जो पीछे का whitespace छोड़ता है grammar को `ws` शोर से मुक्त रखता है।
- **left recursion समाप्त करें।** `expr = expr "+" term | term` को `term (("+") term)*` के रूप में फिर से लिखें और परिणामों को fold करें, या एक library का operator-precedence सहायक उपयोग करें (Megaparsec और Parsec दोनों एक देते हैं)।
- **recursion के लिए `lazy` उपयोग करें।** parenthesized expressions जैसे recursive नियमों को एक विलंबित संदर्भ चाहिए ताकि parser स्थिरांक उपयोग होने से पहले परिभाषित हो।
- **सबसे दूर की विफलता रिपोर्ट करें।** पहुँची सबसे गहरी स्थिति और वहाँ अपेक्षित tokens का समूह ट्रैक करना ऐसे संदेश देता है जो वास्तविक समस्या की ओर इंगित करते हैं।
- **parsing के बाद मान्य करें।** grammar को syntax के बारे में रखें; अर्थविज्ञान (अज्ञात fields, type बेमेल) typed पेड़ पर जाँचें, जैसा `toPredicate` करता है। यह पाठ पर लागू [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/) है।
- **नीचे से ऊपर टेस्ट करें।** हर parser एक फ़ंक्शन है, इसलिए आदिम और छोटे नियमों को सीधे टेस्ट करें, फिर पूरे grammar को property-आधारित round-trip tests के साथ अगर आपके पास एक printer भी है।

## ज्ञात उपयोग

- हैस्केल में Parsec, Megaparsec, और attoparsec। Pandoc के readers और ShellCheck का parser Parsec पर बने हैं।
- एफ़# के लिए FParsec, और Scala के लिए scala-parser-combinators module और fastparse।
- रस्ट में nom, combine, और chumsky; nom binary formats और protocols के लिए व्यापक रूप से उपयोग होता है।
- जावास्क्रिप्ट और TypeScript में Parsimmon और arcsecond।
- ग्राहम हटन की पाठ्यपुस्तक *Programming in Haskell* एक शिक्षण उदाहरण के रूप में शुरुआत से एक parser combinator library बनाती है।

## संबंधित पैटर्न

- [इंटरप्रेटर](../इंटरप्रेटर/): एक पेड़ के रूप में दर्शाई एक भाषा के वाक्यों का मूल्यांकन करता है; parser combinators पाठ से उस पेड़ को बनाने का एक सुविधाजनक तरीक़ा हैं।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): कच्चे इनपुट को सटीक types में बदलने का सिद्धांत; combinators संरचित पाठ के लिए यह करते हैं।
- [मोनाड](../मोनाड/): parser type का `flatMap` बाद की parsing को पहले के परिणामों पर निर्भर होने देता है, जैसे length-prefixed formats में।
- [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/): `map` के साथ `seq` applicative संयोजन है, जो context-free grammars के लिए पर्याप्त है और grammar के स्थैतिक विश्लेषण को सक्षम करता है।
- [फ़ंक्शन कंपोज़िशन](../फ़ंक्शन-कंपोज़िशन/): combinators parsers के लिए विशिष्ट संयोजन हैं।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): हर combinator एक है।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): parsing का सामान्य लक्ष्य, प्रति निर्माण एक मामले के साथ एक typed syntax tree।
- [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/): एकल मानों के लिए द्वार; एक parser संरचित पाठ के लिए द्वार है।

## संदर्भ और आगे पढ़ने के लिए

- Graham Hutton और Erik Meijer, “Monadic Parser Combinators”, Technical Report NOTTCS-TR-96-4, Department of Computer Science, University of Nottingham, 1996। <https://www.cs.nott.ac.uk/~pszgmh/monparsing.pdf>
- Graham Hutton और Erik Meijer, “Monadic Parsing in Haskell”, *Journal of Functional Programming*, 8(4), 1998। <https://doi.org/10.1017/S0956796898003050>
- Philip Wadler, “How to Replace Failure by a List of Successes”, *Functional Programming Languages and Computer Architecture* (FPCA), Springer, 1985।
- Graham Hutton, “Higher-Order Functions for Parsing”, *Journal of Functional Programming*, 2(3), 1992।
- Daan Leijen और Erik Meijer, “Parsec: Direct Style Monadic Parser Combinators for the Real World”, Technical Report UU-CS-2001-27, Utrecht University, 2001।
- Bryan Ford, “Parsing Expression Grammars: A Recognition-Based Syntactic Foundation”, *Proceedings of the ACM Symposium on Principles of Programming Languages* (POPL), 2004।
- Graham Hutton, *Programming in Haskell*, दूसरा संस्करण, Cambridge University Press, 2016। monadic parsers पर एक अध्याय शामिल है।
- Scott Wlaschin, “Understanding Parser Combinators”, F# for Fun and Profit। <https://fsharpforfunandprofit.com/posts/understanding-parser-combinators/>
- Wikipedia, “Parser combinator”। <https://en.wikipedia.org/wiki/Parser_combinator>
