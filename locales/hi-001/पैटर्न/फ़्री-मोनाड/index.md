---
title: फ़्री मोनाड
slug: फ़्री-मोनाड
category: functional
kind: pattern
summary: एक program को निर्देशों की एक डेटा संरचना के रूप में वर्णित करें, फिर उसे बाद में आपके चुने किसी भी interpreter के साथ चलाएँ।
aliases:
  - फ़्री मोनाड
  - मुक्त मोनाड
  - फ़्री संरचना
  - ऑपरेशनल मोनाड
  - Free Monad
  - Free Structure
  - Operational Monad
tags:
  - effects
  - interpreters
  - domain-specific-languages
  - testability
related:
  - मोनाड
  - इंटरप्रेटर
  - टैगलेस-फ़ाइनल
  - कमांड
  - बीजगणितीय-डेटा-टाइप
  - फ़ंक्शनल-कोर-इम्पेरेटिव-शेल
  - ट्रैम्पोलिन
  - टेस्ट-डबल
---
# फ़्री मोनाड

## सारांश

एक free monad प्रभाव वाले चरणों के एक अनुक्रम (“stock स्तर पढ़ें, फिर तीन इकाइयाँ आरक्षित करें, फिर परिणाम log करें”) को सादे डेटा में बदलता है: निर्देशों का एक पेड़ जहाँ हर चरण अगले के लिए एक continuation ले जाता है। उस पेड़ को बनाना कोई प्रभाव नहीं करता। एक अलग interpreter पेड़ पर चलता है और तय करता है कि हर निर्देश का क्या अर्थ है, ताकि वही व्यावसायिक program एक वास्तविक डेटाबेस, एक in-memory टेस्ट fixture, या एक dry-run printer के विरुद्ध चल सके।

## अन्य नाम

फ़्री संरचना (free structure), ऑपरेशनल मोनाड (operational monad)। कुछ libraries encoding को उसके आकार के नाम पर रखती हैं, जैसे उस variant के लिए “Freer” जिसे किसी functor instance की ज़रूरत नहीं, या “डेटा के रूप में program”।

## उद्देश्य

एक program *क्या* करता है उसे इससे अलग करें कि उसके प्रभाव *कैसे* किए जाते हैं, program को एक छोटे निर्देश समूह से बने एक निरीक्षण योग्य मान के रूप में दर्शाकर, और एक या अधिक interpreters देकर जो उस निर्देश समूह को उसका अर्थ देते हैं।

## समस्या

एक ऑर्डर सर्विस में आरक्षण तर्क की कल्पना करें। एक ऑर्डर की हर पंक्ति के लिए यह जाँचता है कि हाथ में कितनी इकाइयाँ हैं, पर्याप्त होने पर stock आरक्षित करता है, न होने पर एक backorder दर्ज करता है, और दोनों ही तरह एक audit log पंक्ति लिखता है। पहला version inventory डेटाबेस client और logger को सीधे कॉल करता है:

- unit tests को एक डेटाबेस चाहिए, या mocks का ढेर जिनका कॉल क्रम कार्यान्वयन से ठीक मेल खाना चाहिए।
- एक product manager एक बड़े थोक ऑर्डर को commit करने से पहले एक “क्या होगा” पूर्वावलोकन माँगता है, और उसे पाने का एकमात्र तरीक़ा तर्क को एक दूसरे फ़ंक्शन में कॉपी करना है जो writes छोड़ देता है।
- operations टीम चाहती है कि हर inventory कॉल एक timeout, एक trace span, और एक पुनः प्रयास से लपेटा जाए। वह लपेटना व्यावसायिक कोड में बिखर जाता है क्योंकि कॉल inline होते हैं।

गहरी समस्या यह है कि व्यावसायिक निर्णय और उसे करने का कार्य जुड़े हुए हैं। एक बार कोड ने `reserve()` कॉल किया, आरक्षण हो चुका। कुछ भी योजना को चलने से पहले नहीं देख सकता।

## संदर्भ और प्रभावी कारक

- **व्यावसायिक नियम infrastructure के बिना टेस्ट योग्य होने चाहिए।** आप PostgreSQL शुरू किए बिना assert करना चाहते हैं कि “एक कम पंक्ति एक backorder उत्पन्न करती है”।
- **वही तर्क कई निष्पादन रणनीतियाँ चाहता है।** production, tests, पूर्वावलोकन, और batch replays सभी अलग प्रभावों के साथ वही चरण चाहते हैं।
- **अनुक्रमण मायने रखता है।** बाद के चरण पहले के परिणामों पर निर्भर करते हैं (आप stock स्तर जाने बिना आरक्षित करने का निर्णय नहीं ले सकते), इसलिए commands की एक सपाट सूची पर्याप्त नहीं।
- **cross-cutting चिंताएँ एक घर चाहती हैं।** tracing, पुनः प्रयास, और metrics को हर कॉल स्थल के बजाय एक interpreter में जोड़ना आसान है।
- **अप्रत्यक्षता की कुछ लागत है।** हर चरण अब एक object और एक closure आवंटित करता है, और stack traces व्यावसायिक कोड के बजाय interpreter में इंगित करते हैं।
- **आपकी भाषा लागत को आकार देती है।** Haskell और Scala के पास encoding को generic बनाने के लिए type मशीनरी है; TypeScript में आप थोड़ा अधिक हाथ से लिखते हैं।

## समाधान

अपने domain को ज़रूरी ऑपरेशनों को निर्देश types के एक बंद समूह के रूप में परिभाषित करें, एक [algebraic data type](https://en.wikipedia.org/wiki/Algebraic_data_type)। हर निर्देश अपने इनपुट और एक continuation ले जाता है: निर्देश के परिणाम से program के शेष तक एक फ़ंक्शन। फिर दो मामलों वाला एक program type परिभाषित करें:

- **Pure**: program समाप्त है और अपना परिणाम रखता है।
- **Step**: program के पास करने को एक निर्देश है, जिसका continuation शेष program देता है।

उसके ऊपर, `pure` और `flatMap` लिखें, जो program type को एक [मोनाड](../मोनाड/) बनाते हैं, ताकि चरण जोड़े जा सकें और बाद के चरण पहले के परिणामों पर निर्भर हो सकें। monad को “free” कहा जाता है क्योंकि यह अपना कोई अर्थ नहीं जोड़ता: यह निर्देश समूह से बनाया जा सकने वाला सबसे सामान्य monad है, बीजगणित में एक [free object](https://en.wikipedia.org/wiki/Free_object) के अर्थ में। सारा अर्थ interpreter से आता है।

प्रतिभागी हैं:

- **निर्देश समूह (बीजगणित)**: हर ऑपरेशन सूचीबद्ध करने वाला डेटा type, जैसे `GetStock`, `Reserve`, और `Log`।
- **Program**: उस निर्देश समूह पर free monad, `pure`, `flatMap`, और प्रति निर्देश एक smart constructor से बना।
- **व्यावसायिक programs**: साधारण फ़ंक्शन जो programs लौटाते हैं, smart constructors से संयोजित।
- **Interpreters**: फ़ंक्शन जो एक program पर चलते हैं और हर निर्देश करते या अनुकरण करते हैं, एक `Promise`, एक टेस्ट परिणाम, नियोजित कार्यों का एक log, या कुछ और उत्पन्न करते हुए।

free monads [कमांड](../कमांड/) और [इंटरप्रेटर](../इंटरप्रेटर/) पैटर्न के फ़ंक्शनल चचेरे भाई हैं: commands डेटा बनते हैं, और एक interpreter एक छोटी भाषा का मूल्यांकन करता है। free monad जो जोड़ता है वह डेटा निर्भरता के साथ अनुक्रमण है, ताकि एक command पिछले वाले के परिणाम से अगला command तय कर सके।

## संरचना

```mermaid
flowchart LR
    BP[Business program] -->|builds| P[Program value: tree of instructions]
    P --> I1[Production interpreter]
    P --> I2[Test interpreter]
    P --> I3[Dry-run interpreter]
    I1 --> DB[(Inventory database)]
    I1 --> LOG[Logger]
    I2 --> MEM[In-memory stock map]
    I3 --> PLAN[List of planned actions]
```

व्यावसायिक program कभी डेटाबेस को नहीं छूता। यह एक मान लौटाता है। हर interpreter वर्तमान निर्देश पर pattern-match करता है, अपने तरीक़े से एक परिणाम प्राप्त करता है (एक नेटवर्क कॉल, एक map lookup, एक पूर्व-निर्धारित उत्तर), उस परिणाम को continuation को देता है, और `Pure` तक पहुँचने तक दोहराता है। क्योंकि interpreter nested कॉलों के बजाय एक लूप है, यह गहरे programs को call stack से भी दूर रखता है, काफ़ी हद तक एक [ट्रैम्पोलिन](../ट्रैम्पोलिन/) की तरह।

## उदाहरण

TypeScript में higher-kinded types नहीं हैं, इसलिए यह उदाहरण एक generic `Free<F, A>` लिखने के बजाय free monad को एक निर्देश समूह के लिए विशिष्ट बनाता है। अधिकांश TypeScript code bases व्यवहार में विचार का ऐसे ही उपयोग करते हैं।

```typescript
// The instruction set. Each instruction holds its inputs and a continuation.
type InventoryOp<Next> =
  | { readonly kind: "getStock"; readonly sku: string; readonly next: (onHand: number) => Next }
  | {
      readonly kind: "reserve";
      readonly sku: string;
      readonly quantity: number;
      readonly next: (reservationId: string) => Next;
    }
  | { readonly kind: "log"; readonly message: string; readonly next: () => Next };

// The free monad over InventoryOp.
type Program<A> =
  | { readonly tag: "pure"; readonly value: A }
  | { readonly tag: "step"; readonly op: InventoryOp<Program<A>> };

function mapOp<A, B>(op: InventoryOp<A>, f: (a: A) => B): InventoryOp<B> {
  switch (op.kind) {
    case "getStock":
      return { kind: "getStock", sku: op.sku, next: (onHand) => f(op.next(onHand)) };
    case "reserve":
      return { kind: "reserve", sku: op.sku, quantity: op.quantity, next: (id) => f(op.next(id)) };
    case "log":
      return { kind: "log", message: op.message, next: () => f(op.next()) };
  }
}

const pure = <A>(value: A): Program<A> => ({ tag: "pure", value });

function flatMap<A, B>(program: Program<A>, f: (a: A) => Program<B>): Program<B> {
  return program.tag === "pure"
    ? f(program.value)
    : { tag: "step", op: mapOp(program.op, (rest) => flatMap(rest, f)) };
}

// Smart constructors: one per instruction.
const getStock = (sku: string): Program<number> =>
  ({ tag: "step", op: { kind: "getStock", sku, next: (onHand) => pure(onHand) } });
const reserve = (sku: string, quantity: number): Program<string> =>
  ({ tag: "step", op: { kind: "reserve", sku, quantity, next: (id) => pure(id) } });
const log = (message: string): Program<void> =>
  ({ tag: "step", op: { kind: "log", message, next: () => pure(undefined) } });
```

व्यावसायिक तर्क साधारण अनुक्रमिक कोड की तरह पढ़ता है, सिवाय इसके कि यह काम करने के बजाय एक विवरण लौटाता है।

```typescript
interface OrderLine { sku: string; quantity: number }

type LineOutcome =
  | { status: "reserved"; sku: string; reservationId: string }
  | { status: "backordered"; sku: string; shortBy: number };

function reserveLine(line: OrderLine): Program<LineOutcome> {
  return flatMap(getStock(line.sku), (onHand) => {
    if (onHand < line.quantity) {
      const shortBy = line.quantity - onHand;
      return flatMap(log(`backorder ${line.sku}: short by ${shortBy}`), () =>
        pure<LineOutcome>({ status: "backordered", sku: line.sku, shortBy }),
      );
    }
    return flatMap(reserve(line.sku, line.quantity), (reservationId) =>
      flatMap(log(`reserved ${line.quantity} x ${line.sku} as ${reservationId}`), () =>
        pure<LineOutcome>({ status: "reserved", sku: line.sku, reservationId }),
      ),
    );
  });
}

function reserveOrder(lines: readonly OrderLine[]): Program<LineOutcome[]> {
  return lines.reduce<Program<LineOutcome[]>>(
    (acc, line) => flatMap(acc, (done) => flatMap(reserveLine(line), (outcome) => pure([...done, outcome]))),
    pure([]),
  );
}
```

अब interpreters। production वाला वास्तविक I/O करता है। टेस्ट वाला एक in-memory map पर एक शुद्ध फ़ंक्शन है। दोनों लूप हैं, इसलिए एक लंबा ऑर्डर चलते समय stack नहीं बढ़ाता।

```typescript
interface InventoryClient {
  stockLevel(sku: string): Promise<number>;
  createReservation(sku: string, quantity: number): Promise<string>;
}

async function runWithClient<A>(
  program: Program<A>,
  client: InventoryClient,
  logger: (message: string) => void,
): Promise<A> {
  let current = program;
  while (current.tag === "step") {
    const op = current.op;
    switch (op.kind) {
      case "getStock":
        current = op.next(await client.stockLevel(op.sku));
        break;
      case "reserve":
        current = op.next(await client.createReservation(op.sku, op.quantity));
        break;
      case "log":
        logger(op.message);
        current = op.next();
        break;
    }
  }
  return current.value;
}

interface TestRun<A> { result: A; stock: Map<string, number>; logs: string[] }

function runInMemory<A>(program: Program<A>, initialStock: ReadonlyMap<string, number>): TestRun<A> {
  const stock = new Map(initialStock);
  const logs: string[] = [];
  let nextId = 1;
  let current = program;
  while (current.tag === "step") {
    const op = current.op;
    switch (op.kind) {
      case "getStock":
        current = op.next(stock.get(op.sku) ?? 0);
        break;
      case "reserve":
        stock.set(op.sku, (stock.get(op.sku) ?? 0) - op.quantity);
        current = op.next(`test-res-${nextId++}`);
        break;
      case "log":
        logs.push(op.message);
        current = op.next();
        break;
    }
  }
  return { result: current.value, stock, logs };
}

// Usage
const order: OrderLine[] = [
  { sku: "MUG-01", quantity: 2 },
  { sku: "TEE-XL", quantity: 5 },
];
const plan = reserveOrder(order); // nothing has happened yet

const preview = runInMemory(plan, new Map([["MUG-01", 10], ["TEE-XL", 3]]));
console.log(preview.result);
// [{ status: "reserved", ... }, { status: "backordered", sku: "TEE-XL", shortBy: 2 }]

declare const inventoryClient: InventoryClient;
const outcomes = await runWithClient(plan, inventoryClient, (m) => console.info(m));
```

वही `plan` मान एक पूर्वावलोकन और वास्तविक run दोनों के रूप में काम आया। टेस्ट interpreter, वर्तमान stock का एक snapshot दिए जाने पर, समस्या कथन की “क्या होगा” सुविधा के रूप में भी काम करता है।

## कब उपयोग करें

- आपके पास domain ऑपरेशनों का एक छोटा, स्थिर समूह है और उन्हें चलाने के कई तरीक़े चाहिए: production, tests, अनुकरण, replay, या एक लागत अनुमान।
- आप एक program को चलने से पहले निरीक्षण, log, अनुकूलित, या रूपांतरित करना चाहते हैं, उदाहरण के लिए कई `getStock` कॉलों को एक query में batch करना।
- आप workflows, टेस्ट परिदृश्यों, या migrations के लिए एक embedded [domain-specific language](https://en.wikipedia.org/wiki/Domain-specific_language) बना रहे हैं, और चरण एक-दूसरे के परिणामों पर निर्भर करते हैं।
- आपकी टीम पहले से Haskell, Scala, या PureScript में काम करती है, जहाँ libraries encoding को सस्ता बनाती हैं।
- आपको एक ज्ञात चरण पर एक निलंबित workflow serialize करना है, जो workflow के डेटा होने पर कहीं आसान है।

## कब उपयोग न करें

- कोड की एक निष्पादन रणनीति है और एक इंटरफ़ेस का सादा [dependency injection](https://en.wikipedia.org/wiki/Dependency_injection) उसे पहले से टेस्ट योग्य बनाता है। एक नक़ली `InventoryClient` पास करना सरल है।
- प्रदर्शन तंग है। हर चरण objects और closures आवंटित करता है, और interpreter प्रति निर्देश एक dispatch जोड़ता है।
- निर्देश समूह अक्सर बदलता है या कई दूसरों के साथ संयोजित होना चाहिए। निर्देश समूहों को संयोजित करने के लिए coproducts और injection मशीनरी (स्वियरस्ट्रा का “data types à la carte”) चाहिए, जो TypeScript में भारी है।
- आपकी टीम monadic कोड से अपरिचित है और विकल्प, [टैगलेस फ़ाइनल](../टैगलेस-फ़ाइनल/) या एक सरल [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/) विभाजन, कम औपचारिकता के साथ वही testability देगा।
- आपको समृद्ध debugging चाहिए। एक interpreter लूप के ज़रिए stack traces इस बारे में कम बताते हैं कि किस व्यावसायिक पंक्ति ने एक त्रुटि उत्पन्न की।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| व्यावसायिक तर्क शुद्ध डेटा है, बिना mocks और बिना I/O के टेस्ट योग्य | boilerplate: निर्देश types, functor mapping, smart constructors |
| एक program, कई interpreters (production, टेस्ट, पूर्वावलोकन, audit) | हर चरण पर आवंटन और dispatch ओवरहेड |
| programs को चलने से पहले निरीक्षण और फिर से लिखा जा सकता है | `flatMap` से बने programs अगले चरण से आगे अपारदर्शी हैं, इसलिए स्थैतिक विश्लेषण सीमित है |
| cross-cutting चिंताएँ हर कॉल स्थल के बजाय एक interpreter में रहती हैं | भाषा समर्थन के बिना कई निर्देश समूहों को संयोजित करना अटपटा है |
| interpreter लूप लंबे अनुक्रमिक programs के लिए stack सुरक्षित हैं | debugging और stack traces interpreter की ओर इंगित करते हैं, व्यावसायिक कोड की ओर नहीं |

केंद्रीय तनाव लचीलेपन और प्रत्यक्षता के बीच है। एक free monad आपको एक program की फिर से व्याख्या करने की अधिकतम स्वतंत्रता देता है, क्योंकि program डेटा के सिवाय कुछ नहीं है। आप उस स्वतंत्रता के लिए हर पंक्ति पर अप्रत्यक्षता से भुगतान करते हैं। इसे वहाँ ख़र्च करें जहाँ आप वास्तव में एक से अधिक interpreter उपयोग करते हैं, या जहाँ निष्पादन से पहले योजना का निरीक्षण एक वास्तविक सुविधा है। अगर आपका एकमात्र लक्ष्य unit testing है, तो एक injected इंटरफ़ेस या एक [टेस्ट डबल](../टेस्ट-डबल/) सस्ता है और अधिकांश पाठक उसे एक नज़र में समझेंगे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **निर्देश समूह को छोटा और domain-आकार रखें।** `Reserve` `SqlQuery` से बेहतर है; एक generic निर्देश infrastructure को वापस व्यावसायिक program में लीक करता है।
- **interpreters को लूप के रूप में लिखें।** एक recursive interpreter लंबे programs पर stack overflow करता है। उदाहरण का लूप एक बार में एक चरण संसाधित करता है।
- **बाएँ-nested `flatMap` द्विघाती है।** एक लंबी सूची को `flatMap(flatMap(flatMap(...)))` में fold करना, जैसा `reserveOrder` करता है, पहले के चरणों पर फिर से चलता है। बड़े इनपुट के लिए, एक “Freer” या codensity-शैली encoding उपयोग करें जो continuations को एक queue में संग्रहीत करता है, जैसा किसेल्योव और इशी के “Freer Monads, More Extensible Effects” में वर्णित है।
- **generator syntax पर विचार करें।** Effect जैसी libraries monadic कोड को एक अनुक्रमिक रूप देने के लिए `function*` और `yield*` उपयोग करती हैं, जो ऊपर दिखाई गई अधिकांश nesting हटाता है।
- **applicative हिस्सों का विश्लेषण किया जा सकता है।** अगर कुछ चरण स्वतंत्र हैं, तो एक applicative (monadic के बजाय) संरचना एक interpreter को उन्हें एक साथ देखने और batch या समानांतर करने देती है। [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/) देखें।
- **interpreter को अलग से टेस्ट करें।** व्यावसायिक programs in-memory interpreter के साथ टेस्ट होते हैं; production interpreter को वास्तविक infrastructure के विरुद्ध एक छोटा integration टेस्ट मिलता है।

## ज्ञात उपयोग

- हैस्केल का `free` package `Free`, `F` (Church-encoded), और संबंधित संरचनाएँ देता है, और embedded DSLs के लिए व्यापक रूप से उपयोग होता है।
- कैट्स Scala के लिए `Free` देता है, ऐसे दस्तावेज़ीकरण के साथ जो एक key-value store DSL के ज़रिए चलता है।
- स्कालाज़ ने Scala पारिस्थितिकी तंत्र में `Free` पेश किया, और रूनार ब्यार्नासन के “Stackless Scala With Free Monads” ने इसे Java virtual machine पर stack-सुरक्षित trampolining के लिए उपयोग किया।
- हैस्केल effect libraries जैसे `freer-simple` और `polysemy` प्रभावों को संयोजित करने के लिए free और freer monad विचारों पर बनती हैं।

## संबंधित पैटर्न

- [मोनाड](../मोनाड/): free monad वह monad है जो आपको बिना अतिरिक्त नियमों के एक निर्देश समूह से मिलता है।
- [टैगलेस फ़ाइनल](../टैगलेस-फ़ाइनल/): मुख्य विकल्प; यह एक डेटा संरचना के बजाय ऑपरेशनों का एक इंटरफ़ेस उपयोग करता है, कम आवंटन और आसान संयोजन के लिए निरीक्षण क्षमता का सौदा करते हुए।
- [इंटरप्रेटर](../इंटरप्रेटर/): object-oriented पूर्वज; एक free monad एक interpreter है जिसकी भाषा परिणामों के साथ अनुक्रमण का समर्थन करती है।
- [कमांड](../कमांड/): एक free monad में निर्देश continuations जुड़े commands हैं।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): निर्देश समूह एक sum type है।
- [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/): व्यावसायिक तर्क को शुद्ध रखने का एक हल्का तरीक़ा; interpreter shell है।
- [ट्रैम्पोलिन](../ट्रैम्पोलिन/): interpreter लूप एक trampoline है जो गहरे programs को stack से दूर रखता है।
- [टेस्ट डबल](../टेस्ट-डबल/): tests में infrastructure बदलने का सरल, object-oriented तरीक़ा।

## संदर्भ और आगे पढ़ने के लिए

- Wouter Swierstra, “Data types à la carte”, *Journal of Functional Programming* 18(4), Cambridge University Press, 2008। वह शोध-पत्र जिसने दिखाया कि संयोजन योग्य निर्देश समूहों पर free monads कैसे बनाएँ और संयोजित करें। <https://doi.org/10.1017/S0956796808006758>
- Gabriella Gonzalez, “Why free monads matter”, Haskell for all, 2012। <https://haskellforall.com/2012/06/you-could-have-invented-free-monads>
- Gabriella Gonzalez, “Purify code using free monads”, Haskell for all, 2012। <https://haskellforall.com/2012/07/purify-code-using-free-monads>
- Rúnar Óli Bjarnason, “Stackless Scala With Free Monads”, 2012। Java virtual machine पर stack सुरक्षा के लिए एक trampoline के रूप में free monad पेश करता है।
- Oleg Kiselyov और Hiromi Ishii, “Freer Monads, More Extensible Effects”, Haskell Symposium, ACM, 2015।
- Paul Chiusano और Rúnar Bjarnason, *Functional Programming in Scala*, Manning, 2014 (Michael Pilquist के साथ दूसरा संस्करण, 2023), बाहरी प्रभावों और I/O पर अध्याय। <https://www.manning.com/books/functional-programming-in-scala-second-edition>
- Cats दस्तावेज़ीकरण, “Free Monad”। <https://typelevel.org/cats/datatypes/freemonad.html>
- Edward Kmett, `free` package दस्तावेज़ीकरण, Hackage। <https://hackage.haskell.org/package/free>
- Wikipedia, “Monad (functional programming)”। <https://en.wikipedia.org/wiki/Monad_(functional_programming)>
