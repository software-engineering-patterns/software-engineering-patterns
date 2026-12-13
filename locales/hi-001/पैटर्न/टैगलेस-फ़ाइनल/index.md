---
title: टैगलेस फ़ाइनल
slug: टैगलेस-फ़ाइनल
category: functional
kind: pattern
summary: व्यावसायिक तर्क को ऑपरेशनों के एक अमूर्त इंटरफ़ेस के विरुद्ध लिखें जिसका परिणाम type एक पैरामीटर है, ताकि हर interpreter चुने कि program चलाने का क्या अर्थ है।
aliases:
  - टैगलेस फ़ाइनल
  - अंततः टैगरहित
  - फ़ाइनल एन्कोडिंग
  - टाइप्ड फ़ाइनल इंटरप्रेटर
  - Tagless Final
  - Finally Tagless
  - Final Encoding
  - Typed Final Interpreter
tags:
  - effects
  - interpreters
  - domain-specific-languages
  - type-classes
related:
  - फ़्री-मोनाड
  - इंटरप्रेटर
  - मोनाड
  - डिपेंडेंसी-इंजेक्शन
  - फ़ंक्शनल-कोर-इम्पेरेटिव-शेल
  - स्ट्रैटेजी
  - टेस्ट-डबल
---
# टैगलेस फ़ाइनल

## सारांश

tagless final domain ऑपरेशनों के एक समूह को एक इंटरफ़ेस (एक “बीजगणित”) के रूप में वर्णित करता है जिसके return types एक अमूर्त type constructor में लिपटे हैं, और व्यावसायिक तर्क को ऐसे फ़ंक्शनों के रूप में लिखता है जो उस constructor में generic हैं। हर ठोस interpreter constructor तय करता है: एक हर ऑपरेशन को एक `Promise` बनाता है, दूसरा उसे tests के लिए एक शुद्ध स्थिति संक्रमण बनाता है, एक और उसे pretty-printing के लिए एक string बनाता है। program कभी एक डेटा संरचना में नहीं बदलता; यह एक interpreter की प्रतीक्षा करता एक फ़ंक्शन है।

## अन्य नाम

अंततः टैगरहित (finally tagless), फ़ाइनल एन्कोडिंग (final encoding), टाइप्ड फ़ाइनल इंटरप्रेटर (typed final interpreter)। Scala और Haskell application कोड में इसे अक्सर “tagless final शैली” या बस “MTL शैली” कहा जाता है, Haskell की `mtl` library के नाम पर जिसकी type classes वही आकार अपनाती हैं।

## उद्देश्य

व्यावसायिक तर्क के एक टुकड़े को कई व्याख्याओं के तहत चलने दें, हर व्याख्या type system द्वारा जाँची गई, बिना एक मध्यवर्ती डेटा संरचना बनाए और बिना तर्क को किसी विशेष प्रभाव type से बाँधे।

## समस्या

[फ़्री मोनाड](../फ़्री-मोनाड/) में उपयोग किया गया वही ऑर्डर-आरक्षण तर्क लें: stock खोजें, पर्याप्त होने पर आरक्षित करें, अन्यथा एक backorder दर्ज करें, और परिणाम log करें। आप चाहते हैं कि यह production में promises लौटाने वाली एक inventory सर्विस के विरुद्ध चले, और tests में बिना इवेंट लूप के एक तेज़, नियतात्मक, शुद्ध गणना के रूप में। आप एक “वर्णन” मोड भी चाहते हैं जो एक audit trail के लिए print करे कि कोड क्या करेगा।

एक सादे injected इंटरफ़ेस के साथ, हर ऑपरेशन `Promise<T>` लौटाता है, इसलिए टेस्ट version को फिर भी asynchronous होना होगा और वर्णन version को promises नक़ली बनाने होंगे। एक free monad के साथ, आप program की जैसे चाहें व्याख्या कर सकते हैं, लेकिन आप हर कॉल के लिए निर्देश objects का एक पेड़ बनाते और उस पर चलते हैं, हर निर्देश के लिए एक mapping फ़ंक्शन लिखते हैं, और संघर्ष करते हैं जब आप inventory ऑपरेशनों को, मान लीजिए, एक भुगतान निर्देश समूह के साथ मिलाना चाहते हैं।

आप कम मशीनरी के साथ व्याख्या का लचीलापन चाहते हैं।

## संदर्भ और प्रभावी कारक

- **प्रभाव type एक विकल्प होना चाहिए, दिया हुआ नहीं।** production promises चाहता है, tests synchronous शुद्ध मान चाहते हैं, विश्लेषण पूरी तरह कुछ और चाहता है।
- **interpreters में type सुरक्षा।** हर interpreter को compiler द्वारा हर ऑपरेशन को सही types के साथ लागू करने के लिए मजबूर किया जाना चाहिए।
- **क्षमताओं का संयोजन।** एक फ़ंक्शन जिसे inventory और भुगतान चाहिए उसे अपने signature में ऐसा कहना चाहिए, और कुछ अधिक नहीं।
- **प्रदर्शन।** हर चरण के लिए एक डेटा संरचना आवंटित करना, जैसा एक free monad करता है, ऐसा ओवरहेड है जिससे आप बचना चाहेंगे।
- **भाषा समर्थन भिन्न होता है।** tagless final एक type constructor (`F<_>`) पर अमूर्तन पर निर्भर करता है। Haskell और Scala इसका सीधे समर्थन करते हैं। TypeScript को एक encoding चाहिए।
- **पठनीयता।** अत्यधिक generic signatures नए लोगों को डराते हैं। बहुत अधिक अमूर्तन एक सरल workflow को दफ़ना सकता है।

## समाधान

निर्देशों के एक डेटा type (एक free monad द्वारा उपयोग किया “प्रारंभिक” encoding) के बजाय, ऑपरेशनों का एक इंटरफ़ेस घोषित करें: “अंतिम” encoding। इसे एक type constructor `F` द्वारा पैरामीटरीकृत करें, ताकि एक संख्या लौटाने वाले ऑपरेशन का type `F<number>` हो। व्यावसायिक तर्क बीजगणित लेता है, साथ में चरणों को अनुक्रमित करने के लिए `F` के लिए एक [मोनाड](../मोनाड/) instance, और `F<Result>` लौटाता है। यह कभी नहीं जानता कि `F` क्या है।

नाम कैरेट, किसेल्योव, और शान से आता है, जिन्होंने उस run-time “tags” के बिना embedded भाषाओं के लिए typed interpreters लिखने के लिए तकनीक का उपयोग किया जो एक डेटा संरचना में मामलों को अलग करते हैं। इंटरफ़ेस methods भाषा के constructors हैं; इंटरफ़ेस लागू करना एक interpreter लिखना है।

प्रतिभागी हैं:

- **बीजगणित**: `Inventory<F>` जैसा एक इंटरफ़ेस जिसमें प्रति domain ऑपरेशन एक method, हर एक `F<T>` लौटाता हुआ।
- **अनुक्रमण क्षमता**: एक `Monad<F>` (`of` और `flatMap`) ताकि programs निर्भर चरणों को जोड़ सकें।
- **Program**: `F` में generic एक फ़ंक्शन जो केवल बीजगणित और monad उपयोग करता है।
- **Interpreters**: एक चुने `F` के लिए बीजगणित और monad के ठोस कार्यान्वयन, जैसे `Promise`, एक शुद्ध स्थिति फ़ंक्शन, या एक स्थिर string।

एक सादे इंटरफ़ेस के [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) की तुलना में, अंतर यह है कि *return type* भी अमूर्त है, इसलिए interpreters गणना की एक पूरी तरह अलग धारणा चुनने के लिए स्वतंत्र हैं। [स्ट्रैटेजी](../स्ट्रैटेजी/) पैटर्न की तुलना में, यहाँ “strategy” ऑपरेशनों की एक पूरी भाषा है, program के किनारे पर एक बार चुनी गई।

## संरचना

```mermaid
classDiagram
    class Inventory~F~ {
        <<interface>>
        stockLevel(sku) F~number~
        reserve(sku, qty) F~string~
        log(message) F~void~
    }
    class Monad~F~ {
        <<interface>>
        of(a) F~A~
        flatMap(fa, f) F~B~
    }
    class reserveLine~F~ {
        <<function>>
    }
    class PromiseInterpreter
    class StateInterpreter
    reserveLine ..> Inventory : uses
    reserveLine ..> Monad : uses
    PromiseInterpreter ..|> Inventory : F = Promise
    StateInterpreter ..|> Inventory : F = State
```

program दो इंटरफ़ेस पर निर्भर करता है और किसी और पर नहीं। application के किनारे पर आप एक interpreter चुनते हैं, जो `F` तय करता है, और उसके साथ program कॉल करते हैं। परिणाम उस interpreter की दुनिया में एक `F<Result>` है: एक promise जिसका आप production में await करते हैं, या एक फ़ंक्शन जिसे आप tests में एक प्रारंभिक स्थिति पर लागू करते हैं।

## उदाहरण

TypeScript सीधे `F<_>` नहीं लिख सकता, इसलिए यह उदाहरण higher-kinded types का एक छोटा, सुप्रसिद्ध encoding उपयोग करता है: एक `type` field वाला एक इंटरफ़ेस जो `this["A"]` को संदर्भित करता है। Effect जैसी libraries वही चाल उपयोग करती हैं।

```typescript
// Minimal higher-kinded type encoding.
interface HKT { readonly A: unknown; readonly type: unknown }
type Kind<F extends HKT, A> = (F & { readonly A: A })["type"];

interface Monad<F extends HKT> {
  of<A>(value: A): Kind<F, A>;
  flatMap<A, B>(fa: Kind<F, A>, f: (a: A) => Kind<F, B>): Kind<F, B>;
}

// The algebra: domain operations with an abstract result type.
interface Inventory<F extends HKT> {
  stockLevel(sku: string): Kind<F, number>;
  reserve(sku: string, quantity: number): Kind<F, string>;
  log(message: string): Kind<F, void>;
}
```

व्यावसायिक program `F` में generic है। यह await नहीं कर सकता, एक डेटाबेस को नहीं छू सकता, और धोखा नहीं दे सकता: यह केवल वही ऑपरेशन कर सकता है जो इसे दिए गए।

```typescript
interface OrderLine { sku: string; quantity: number }

type LineOutcome =
  | { status: "reserved"; sku: string; reservationId: string }
  | { status: "backordered"; sku: string; shortBy: number };

function reserveLine<F extends HKT>(M: Monad<F>, inv: Inventory<F>, line: OrderLine): Kind<F, LineOutcome> {
  return M.flatMap(inv.stockLevel(line.sku), (onHand) => {
    if (onHand < line.quantity) {
      const outcome: LineOutcome = { status: "backordered", sku: line.sku, shortBy: line.quantity - onHand };
      return M.flatMap(inv.log(`backorder ${line.sku}: short by ${outcome.shortBy}`), () => M.of(outcome));
    }
    return M.flatMap(inv.reserve(line.sku, line.quantity), (reservationId) => {
      const outcome: LineOutcome = { status: "reserved", sku: line.sku, reservationId };
      return M.flatMap(inv.log(`reserved ${line.quantity} x ${line.sku}`), () => M.of(outcome));
    });
  });
}

function reserveOrder<F extends HKT>(M: Monad<F>, inv: Inventory<F>, lines: readonly OrderLine[]): Kind<F, LineOutcome[]> {
  return lines.reduce<Kind<F, LineOutcome[]>>(
    (acc, line) => M.flatMap(acc, (done) => M.flatMap(reserveLine(M, inv, line), (o) => M.of([...done, o]))),
    M.of([]),
  );
}
```

production interpreter `F` के रूप में `Promise` चुनता है:

```typescript
interface PromiseK extends HKT { readonly type: Promise<this["A"]> }

const promiseMonad: Monad<PromiseK> = {
  of: (value) => Promise.resolve(value),
  flatMap: (fa, f) => fa.then(f),
};

interface InventoryClient {
  stockLevel(sku: string): Promise<number>;
  createReservation(sku: string, quantity: number): Promise<string>;
}

const liveInventory = (client: InventoryClient): Inventory<PromiseK> => ({
  stockLevel: (sku) => client.stockLevel(sku),
  reserve: (sku, quantity) => client.createReservation(sku, quantity),
  log: async (message) => console.info(message),
});
```

टेस्ट interpreter `F` के रूप में एक शुद्ध स्थिति संक्रमण चुनता है: वर्तमान गोदाम स्थिति से एक परिणाम और एक नई स्थिति तक एक फ़ंक्शन। कोई promises नहीं, कोई mocks नहीं, कोई घड़ी नहीं।

```typescript
interface Warehouse { readonly stock: ReadonlyMap<string, number>; readonly logs: readonly string[]; readonly nextId: number }

interface StateK extends HKT { readonly type: (w: Warehouse) => readonly [this["A"], Warehouse] }

const stateMonad: Monad<StateK> = {
  of: (value) => (w) => [value, w],
  flatMap: (fa, f) => (w) => {
    const [a, w2] = fa(w);
    return f(a)(w2);
  },
};

const testInventory: Inventory<StateK> = {
  stockLevel: (sku) => (w) => [w.stock.get(sku) ?? 0, w],
  reserve: (sku, quantity) => (w) => {
    const stock = new Map(w.stock).set(sku, (w.stock.get(sku) ?? 0) - quantity);
    return [`res-${w.nextId}`, { ...w, stock, nextId: w.nextId + 1 }];
  },
  log: (message) => (w) => [undefined, { ...w, logs: [...w.logs, message] }],
};

// Usage: the same program, two interpreters.
const order: OrderLine[] = [
  { sku: "MUG-01", quantity: 2 },
  { sku: "TEE-XL", quantity: 5 },
];

const [outcomes, after] = reserveOrder(stateMonad, testInventory, order)({
  stock: new Map([["MUG-01", 10], ["TEE-XL", 3]]),
  logs: [],
  nextId: 1,
});
console.log(outcomes, after.stock.get("MUG-01")); // reserved + backordered, 8 left

declare const client: InventoryClient;
const live = await reserveOrder(promiseMonad, liveInventory(client), order);
```

ध्यान दें कि टेस्ट run एक साधारण synchronous फ़ंक्शन कॉल है। property-आधारित tests इसे प्रति सेकंड हज़ारों बार चला सकते हैं।

## कब उपयोग करें

- आपको वही व्यावसायिक तर्क गणना की वास्तव में अलग धारणाओं के तहत चलाना है: asynchronous I/O, tests के लिए शुद्ध स्थिति, tracing, लागत अनुमान, या कोड उत्पादन।
- आप Scala या Haskell में काम करते हैं, जहाँ type classes और higher-kinded types शैली को मुहावरेदार बनाते हैं और Cats Effect और `mtl` जैसी libraries द्वारा अच्छी तरह समर्थित हैं।
- आप चाहते हैं कि फ़ंक्शन signatures क्षमताओं को ठीक से घोषित करें: एक फ़ंक्शन जो `Inventory<F>` और `Payments<F>` लेता है email नहीं भेज सकता।
- आप कई typed व्याख्याओं के साथ एक embedded [domain-specific language](https://en.wikipedia.org/wiki/Domain-specific_language) लिख रहे हैं, जैसे मूल्यांकन, pretty-print, और अनुकूलन, जो कैरेट, किसेल्योव, और शान की मूल सेटिंग है।
- आपने एक [फ़्री मोनाड](../फ़्री-मोनाड/) आज़माया और प्रति-चरण आवंटन या निर्देश समूहों को संयोजित करने की कठिनाई एक समस्या बन गई।

## कब उपयोग न करें

- आपको ज़रूरी हर interpreter वही प्रभाव type लौटाता है, आमतौर पर `Promise`। एक सादा इंटरफ़ेस और [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) कहीं सरल types के साथ वही बदलाव क्षमता देता है।
- आपको पूरे program को चलाने से पहले निरीक्षण या रूपांतरित करना है, उदाहरण के लिए कॉलों को batch या पुनः क्रमित करने के लिए। एक free या applicative संरचना program को डेटा के रूप में उजागर करती है; tagless final नहीं करता।
- आपकी टीम मुख्य रूप से TypeScript, Java, या Go लिखती है और higher-kinded type encodings के लिए कोई रुचि नहीं रखती। संज्ञानात्मक लागत वास्तविक है और त्रुटि संदेश ख़राब हैं।
- domain तर्क इतना छोटा है कि एक [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/) विभाजन उसे पहले से शुद्ध रखता है।
- आप पाते हैं कि आप `F` में ऐसा generic कोड लिख रहे हैं जो केवल एक `F` के साथ कभी उपयोग होता है। वह बिना ग्राहक का अमूर्तन है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई मध्यवर्ती डेटा संरचना नहीं, इसलिए एक free monad से कम आवंटन | programs फ़ंक्शन हैं, इसलिए उन्हें डेटा के रूप में निरीक्षण या अनुकूलित नहीं किया जा सकता |
| interpreters को हर ऑपरेशन कवर करने के लिए compiler द्वारा जाँचा जाता है | भारी generic signatures; नए लोगों और higher-kinded types रहित भाषाओं के लिए कठिन |
| क्षमताएँ पैरामीटर या type-class बाधाएँ जोड़कर संयोजित होती हैं | नियम (`reserve` को क्या गारंटी देनी चाहिए) types में नहीं, दस्तावेज़ीकरण और tests में रहते हैं |
| टेस्ट interpreters शुद्ध और synchronous हो सकते हैं | केवल एक तरह से चलने वाले कोड का अति-अमूर्तन आसान |
| एक नया interpreter जोड़ने के लिए programs में कोई बदलाव नहीं चाहिए | एक नया ऑपरेशन जोड़ना हर interpreter को छूता है (दूसरी दिशा में [expression problem](https://en.wikipedia.org/wiki/Expression_problem)) |

केंद्रीय तनाव अमूर्तन और सादगी के बीच है। प्रभाव type का अमूर्तन आपको ऐसे interpreters देता है जो एक निश्चित `Promise` के साथ असंभव होते, लेकिन हर पाठक हर signature पर उस अमूर्तन के लिए भुगतान करता है। Scala और Haskell में, जहाँ समुदाय और tooling इसकी अपेक्षा करते हैं, क़ीमत कम है। TypeScript में encoding काम करता है, जैसा उदाहरण दिखाता है, लेकिन अधिकांश टीमें promises लौटाने वाले एक injected इंटरफ़ेस और एक शुद्ध core से अधिकांश लाभ पाती हैं। tagless final तब चुनें जब आप वास्तव में तर्क को एक से अधिक प्रभाव type के तहत चलाएँगे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **बीजगणितों को छोटा और सुसंगत रखें।** एक `AppAlgebra` के बजाय `Inventory`, `Payments`, और `Notifications` को बाँटें। programs फिर केवल वही घोषित करते हैं जो वे उपयोग करते हैं।
- **नियम लिखें।** “हाथ में जितना है उससे अधिक आरक्षित करना अनुमत है और ऋणात्मक हो जाता है” या “reserve प्रति ऑर्डर idempotent है” ऐसे अनुबंध हैं जिनका हर interpreter को सम्मान करना होगा। उन्हें साझा tests के रूप में encode करें जो हर interpreter के विरुद्ध चलते हैं।
- **interpreter लीक करने से बचें।** एक बार एक program अपने परिणाम पर `.then` कॉल करता है, वह अब generic नहीं है। code review को generic कोड में `F`-विशिष्ट कॉल पकड़ने चाहिए।
- **stack सुरक्षा का ध्यान रखें।** ऊपर का स्थिति interpreter closures nest करता है; बहुत लंबे अनुक्रम stack overflow कर सकते हैं। `flatMap` के अंदर एक [ट्रैम्पोलिन](../ट्रैम्पोलिन/) इसे ठीक करता है।
- **जहाँ चरण स्वतंत्र हैं वहाँ `Applicative` को प्राथमिकता दें।** केवल एक [एप्लिकेटिव फ़ंक्टर](../एप्लिकेटिव-फ़ंक्टर/) की आवश्यकता interpreters को स्वतंत्र चरण समानांतर चलाने देती है।
- **Scala 3 और Haskell में, type-class बाधाएँ उपयोग करें** (`F[_]: Monad: Inventory`) instances को हाथ से पास करने के बजाय।

## ज्ञात उपयोग

- हैस्केल की `mtl` library `MonadState` और `MonadReader` जैसी classes परिभाषित करती है जो उसी अंतिम शैली में उपयोग होती हैं, और बहुत सा Haskell application कोड उनके विरुद्ध लिखा जाता है।
- स्काला में Cats और Cats Effect सेवाओं को `IO` और टेस्ट प्रभावों के लिए interpreters के साथ `trait Service[F[_]]` के रूप में लिखने को प्रोत्साहित करते हैं; Typelevel पारिस्थितिकी तंत्र (http4s, Doobie, FS2) ऐसे ही बना है।
- ओलेग किसेल्योव का tagless-final पाठ्यक्रम और कोड संग्रह typed embedded भाषाओं के लिए interpreters दिखाते हैं, आंशिक मूल्यांकनकर्ताओं और compilers सहित।

## संबंधित पैटर्न

- [फ़्री मोनाड](../फ़्री-मोनाड/): उसी विचार का प्रारंभिक encoding; programs डेटा हैं, व्याख्या बाद में होती है, और programs का निरीक्षण किया जा सकता है।
- [इंटरप्रेटर](../इंटरप्रेटर/): object-oriented version; tagless final syntax tree को constructors के एक इंटरफ़ेस से बदलता है।
- [मोनाड](../मोनाड/): वह अनुक्रमण क्षमता जिसकी tagless final programs `F` से अपेक्षा करते हैं।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): जब प्रभाव type निश्चित हो तो सरल तकनीक।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): एक इंटरफ़ेस के पीछे एक algorithm बदलना; tagless final एक पूरी भाषा बदलता है।
- [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/): प्रभाव type का अमूर्तन किए बिना तर्क को शुद्ध रखने के लिए एक architectural विकल्प।
- [टेस्ट डबल](../टेस्ट-डबल/): सहयोगियों को बदलने का पारंपरिक तरीक़ा; एक शुद्ध टेस्ट interpreter एक पूर्णतः नियमबद्ध double है।

## संदर्भ और आगे पढ़ने के लिए

- Jacques Carette, Oleg Kiselyov, और Chung-chieh Shan, “Finally tagless, partially evaluated: Tagless staged interpreters for simpler typed languages”, *Journal of Functional Programming* 19(5), Cambridge University Press, 2009। <https://doi.org/10.1017/S0956796809007205>
- Oleg Kiselyov, “Typed Tagless Final Interpreters”, व्याख्यान नोट्स, *Generic and Indexed Programming*, Lecture Notes in Computer Science 7470, Springer, 2012 में। <https://okmij.org/ftp/tagless-final/course/lecture.pdf>
- Oleg Kiselyov, “Tagless-Final Style”, संकलित शोध-पत्र और कोड। <https://okmij.org/ftp/tagless-final/>
- Paul Chiusano और Rúnar Bjarnason, *Functional Programming in Scala*, Manning, 2014 (Michael Pilquist के साथ दूसरा संस्करण, 2023)। <https://www.manning.com/books/functional-programming-in-scala-second-edition>
- `mtl` package दस्तावेज़ीकरण, Hackage। <https://hackage.haskell.org/package/mtl>
- Typelevel, Cats Effect दस्तावेज़ीकरण। <https://typelevel.org/cats-effect/>
- Wikipedia, “Expression problem”। <https://en.wikipedia.org/wiki/Expression_problem>
- Wikipedia, “Type class”। <https://en.wikipedia.org/wiki/Type_class>
