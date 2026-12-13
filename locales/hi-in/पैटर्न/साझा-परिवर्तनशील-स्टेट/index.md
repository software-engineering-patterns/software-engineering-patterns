---
title: साझा परिवर्तनशील स्टेट
slug: साझा-परिवर्तनशील-स्टेट
category: anti-patterns
kind: anti-pattern
summary: data जिसे कई समवर्ती threads, tasks, या अनुरोध बिना एक स्पष्ट स्वामी या समन्वय के पढ़ और बदल दोनों सकते हैं, जो races, खोए updates, और ऐसे bugs उत्पन्न करता है जिन्हें पुनरुत्पादित करना कठिन है।
aliases:
  - साझा परिवर्तनशील स्थिति
  - असमकालिक साझा स्थिति
  - साझा वैश्विक स्थिति
  - Shared Mutable State
  - Unsynchronized Shared State
  - Shared Global State
tags:
  - concurrency
  - state-management
  - thread-safety
  - immutability
related:
  - परिवर्तनशील-डेटा
  - ग्लोबल-डेटा
  - अपरिवर्तनीय-ऑब्जेक्ट
  - एक्टर-मॉडल
  - मॉनिटर-ऑब्जेक्ट
  - कॉपी-ऑन-राइट
  - ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
  - सिंगलटन
---
# साझा परिवर्तनशील स्टेट

## सारांश

shared mutable state वह data है जिस तक नियंत्रण का एक से अधिक समवर्ती प्रवाह पहुँच सकता है और बदल सकता है: एक Java सर्विस में threads, Node.js में ओवरलैपिंग `async` functions, एक ही process द्वारा संभाले अनुरोध, memory साझा करने वाले workers। हर टुकड़ा अपने आप में उचित है; संयोजन समस्या है। जब दो प्रवाह बिना समन्वय के एक ही data पढ़ते और लिखते हैं, परिणाम timing पर निर्भर करता है, इसलिए आपको खोए updates, आधे-अपडेट objects, और एक user का data दूसरे user के अनुरोध में लीक होना मिलता है।

## अन्य नाम

असमकालिक साझा स्थिति (Unsynchronized Shared State), साझा वैश्विक स्थिति (Shared Global State)। Rust समुदाय इसके द्वारा उल्लंघित नियम को “aliasing XOR mutability” के रूप में सारांशित करता है: एक मान के कई पाठक या एक लेखक हो सकते हैं, कभी एक साथ दोनों नहीं। Brian Goetz और उनके सह-लेखक *Java Concurrency in Practice* (2006) की शुरुआत में वही विचार बताते हैं: जब कई threads बिना synchronization के एक परिवर्तनशील स्थिति variable तक पहुँचते हैं, program टूटा है, और आप इसे variable साझा न करके, इसे अपरिवर्तनीय बनाकर, या हर पहुँच को synchronize करके ठीक करते हैं।

यह प्रविष्टि concurrency ख़तरे के बारे में है। Fowler की *Refactoring* से पड़ोसी code smells [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/) और [ग्लोबल डेटा](../ग्लोबल-डेटा/) single-threaded कोड में वही घटकों का वर्णन करते हैं, जहाँ लागत मुख्य रूप से समझ है: आप नहीं बता सकते कि किसने एक मान बदला। shared mutable state वह है जो वे smells बन जाते हैं जब दो चीज़ें एक साथ चलती हैं।

## लक्षण

- **Heisenbugs।** विफलताएँ जो logging जोड़ने या एक debugger संलग्न करने पर ग़ायब हो जाती हैं, क्योंकि वे timing बदलते हैं। यह शब्द Heisenberg अनिश्चितता सिद्धांत पर एक शब्द-खेल है; [Heisenbug](https://en.wikipedia.org/wiki/Heisenbug) देखें।
- **खोए updates और असंभव योग।** inventory ऋणात्मक हो जाती है, counters कम गिनते हैं, दो ग्राहकों को एक ही seat मिलती है, एक शेष ठीक एक transaction से ग़लत है।
- **ग़लत user का data।** एक response में दूसरे tenant का नाम या दूसरे अनुरोध का ID होता है, आमतौर पर भार में।
- **समस्याएँ केवल भार में या production में।** एक single-user स्थानीय run में सब कुछ काम करता है और 50 समवर्ती अनुरोधों के साथ टूटता है।
- **concurrency के आसपास flaky परीक्षण।** परीक्षण जो अकेले पास होते हैं और समानांतर में विफल होते हैं, या सौ runs में एक बार विफल होते हैं। [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/) देखें।
- **हर जगह रक्षात्मक locks।** `synchronized` या mutex calls से छिड़का कोड जिसे कोई उचित नहीं ठहरा सकता, साथ में deadlocks और प्रतिस्पर्धा जो वे पैदा करते हैं।
- **module-स्तरीय `let` variables या परिवर्तनशील singletons** जो “वर्तमान user”, “वर्तमान tenant”, या “वर्तमान transaction” जैसे प्रति-अनुरोध data रखते हैं।

## कारण

- **concurrency को बाद का विचार मानना।** एक समय में एक caller के लिए लिखा कोड बाद में एक thread pool, एक async web framework, या एक serverless runtime द्वारा चलाया जाता है जो instances का पुन: उपयोग करता है।
- **globals की सुविधा।** एक module-स्तरीय map या एक [सिंगलटन](../सिंगलटन/) data cache करने या “वर्तमान अनुरोध” छिपाने का सबसे आसान स्थान है, और यह एक demo में पूरी तरह काम करता है।
- **runtime को ग़लत समझना।** “JavaScript single-threaded है, इसलिए कोई races नहीं” आधा सच है। JavaScript में सामान्य objects पर कोई data races नहीं, लेकिन हर `await` एक बिंदु है जहाँ अन्य tasks चलते हैं, इसलिए एक check-then-act अनुक्रम जो एक `await` तक फैलता है एक [race condition](https://en.wikipedia.org/wiki/Race_condition) है।
- **aliasing।** एक method से एक आंतरिक array या map लौटाना एक परिवर्तनशील reference देता है। Fowler का bliki single-threaded संस्करण को एक aliasing bug कहता है; concurrency के साथ यह एक race बन जाता है।
- **check-then-act और read-modify-write।** “अगर stock पर्याप्त है, तो इसे घटाएँ” और `count = count + 1` दो या तीन चरण हैं जिन्हें एक के रूप में होना चाहिए। [atomicity](https://en.wikipedia.org/wiki/Linearizability) के बिना, एक अन्य प्रवाह बीच में फिसल सकता है। यह [time-of-check to time-of-use](https://en.wikipedia.org/wiki/Time_of_check_to_time_of_use) सुरक्षा bug के समान आकार है।
- **स्थिति पर फिर से विचार किए बिना बाहर scale करना।** एक in-memory cache जो एक server पर सत्य का स्रोत था ग़लत है जिस क्षण एक दूसरा instance शुरू होता है।

## परिणाम

- **दूषित data।** खोए updates और असंगत invariants database और ledger तक पहुँचते हैं, जहाँ उन्हें खोजना और मरम्मत करना महँगा है।
- **सुरक्षा और गोपनीयता घटनाएँ।** साझा variables में प्रति-अनुरोध data users के बीच लीक होता है।
- **अपुनरुत्पादनीय दोष।** bug एक विशिष्ट interleaving पर निर्भर करता है, इसलिए यह शिखर traffic पर production में दिखता है और कभी एक developer की मशीन पर नहीं। debugging लागतें बहुत अधिक हैं।
- **बदलाव का डर।** लोग उस कोड को छूने से डरते हैं जिसके बारे में वे तर्क नहीं कर सकते, इसलिए यह कठोर हो जाता है।
- **lock-संबंधित विफलताएँ।** races को टुकड़ों में locks से ठीक करना deadlocks, प्राथमिकता उलटाव, और प्रतिस्पर्धा में throughput पतन प्रस्तुत करता है।
- **अवरुद्ध scaling।** आप सुरक्षित रूप से अधिक instances या अधिक threads नहीं चला सकते, इसलिए प्रदर्शन काम रुक जाता है।

## उदाहरण

एक ticketing सर्विस सामान्य-प्रवेश tickets बेचती है। एक middleware वर्तमान ग्राहक set करता है, और आरक्षण कोड stock जाँचता है, एक payment hold रखता है, फिर stock घटाता है।

```typescript
// tickets.ts
export interface PaymentHolds { hold(customerId: string, cents: number): Promise<string> }
export interface Reservation { holdId: string; customerId: string; sku: string; quantity: number }

const PRICE_CENTS = 5_000;
export const stock = new Map<string, number>([["GA-2030-06-01", 2]]);
export const reservations: Reservation[] = [];
let currentCustomerId = "anonymous";

// Called by request middleware before the handler runs.
export function setCurrentCustomer(id: string): void { currentCustomerId = id; }

export async function reserve(sku: string, quantity: number, payments: PaymentHolds): Promise<Reservation> {
  const available = stock.get(sku) ?? 0;
  if (available < quantity) throw new Error(`Sold out: ${sku}`);

  const holdId = await payments.hold(currentCustomerId, quantity * PRICE_CENTS); // other requests run here

  stock.set(sku, available - quantity);
  const reservation = { holdId, customerId: currentCustomerId, sku, quantity };
  reservations.push(reservation);
  return reservation;
}

export function allReservations(): Reservation[] { return reservations; } // hands out the live array
```

दो अनुरोध एक साथ क़रीब आते हैं:

```typescript
import { allReservations, reserve, setCurrentCustomer, stock, type PaymentHolds } from "./tickets.js";

const payments: PaymentHolds = {
  async hold(customerId, cents) {
    await new Promise((r) => setTimeout(r, 20)); // network latency
    return `hold-${customerId}-${cents}`;
  },
};

setCurrentCustomer("alice");
const forAlice = reserve("GA-2030-06-01", 2, payments);
setCurrentCustomer("bob");
const forBob = reserve("GA-2030-06-01", 2, payments);

console.log(await Promise.all([forAlice, forBob]));
// [ { holdId: 'hold-alice-10000', customerId: 'bob', ... },
//   { holdId: 'hold-bob-10000',   customerId: 'bob', ... } ]
console.log(stock.get("GA-2030-06-01")); // 0, after selling 4 tickets out of 2

allReservations().length = 0; // any caller can wipe the live list
```

एक कारण से तीन अलग bugs आते हैं:

1. **खोया update (oversell)।** दोनों अनुरोध किसी के `stock.set` तक पहुँचने से पहले `available = 2` पढ़ते हैं, इसलिए दोनों सफल होते हैं और दोनों 0 लिखते हैं। दो वाले एक venue खंड के लिए चार tickets बेचे जाते हैं।
2. **संदर्भ लीक।** `currentCustomerId` को `await` के बाद फिर से पढ़ा जाता है, जिस समय तक Bob के middleware ने इसे overwrite कर दिया है। Alice का भुगतान किया आरक्षण Bob के नाम के अंतर्गत दर्ज होता है।
3. **aliasing।** `allReservations` आंतरिक array लौटाता है, इसलिए एक reporting endpoint जो अपने परिणाम को sort या clear करता है सर्विस के अपने data को बदलता है।

कोई threads शामिल नहीं। वास्तविक threads के साथ Java या Go में वही कोड ऊपर से फटे reads और memory-दृश्यता समस्याएँ जोड़ेगा।

## रीफ़ैक्टर किया गया समाधान

Goetz के तीन सुधार मेनू हैं: साझा न करें, केवल अपरिवर्तनीय data साझा करें, या हर पहुँच का समन्वय करें। व्यवहार में आप उन्हें मिलाते हैं। परिवर्तनशील स्थिति के हर टुकड़े को एक स्वामी दें, एक सीमा पार करने वाली हर चीज़ को अपरिवर्तनीय बनाएँ, और हर check-and-update को एक अकेला परमाणु चरण बनाएँ।

```typescript
// tickets.ts
export interface PaymentHolds { hold(customerId: string, cents: number): Promise<string> }
export interface Reservation {
  readonly holdId: string;
  readonly customerId: string;
  readonly sku: string;
  readonly quantity: number;
}
export interface RequestContext { readonly customerId: string }

const PRICE_CENTS = 5_000;

// Owns the counts. Every method is synchronous, so in JavaScript's event loop
// each call runs to completion with no other task interleaving.
export class Inventory {
  readonly #onHand: Map<string, number>;
  constructor(initial: Iterable<readonly [string, number]>) { this.#onHand = new Map(initial); }

  tryTake(sku: string, quantity: number): boolean {
    const available = this.#onHand.get(sku) ?? 0;
    if (available < quantity) return false;
    this.#onHand.set(sku, available - quantity);
    return true;
  }

  giveBack(sku: string, quantity: number): void {
    this.#onHand.set(sku, (this.#onHand.get(sku) ?? 0) + quantity);
  }

  snapshot(): ReadonlyMap<string, number> { return new Map(this.#onHand); }
}

export class TicketDesk {
  readonly #reservations: Reservation[] = [];
  constructor(private readonly inventory: Inventory, private readonly payments: PaymentHolds) {}

  // Context is a parameter, not a global, so it cannot change under us.
  async reserve(ctx: RequestContext, sku: string, quantity: number): Promise<Reservation> {
    if (!this.inventory.tryTake(sku, quantity)) throw new Error(`Sold out: ${sku}`);
    try {
      const holdId = await this.payments.hold(ctx.customerId, quantity * PRICE_CENTS);
      const reservation: Reservation = Object.freeze({ holdId, customerId: ctx.customerId, sku, quantity });
      this.#reservations.push(reservation);
      return reservation;
    } catch (err) {
      this.inventory.giveBack(sku, quantity); // compensate if the hold fails
      throw err;
    }
  }

  reservations(): readonly Reservation[] { return [...this.#reservations]; }
}
```

```typescript
import { Inventory, TicketDesk, type PaymentHolds } from "./tickets.js";

const payments: PaymentHolds = {
  async hold(customerId, cents) {
    await new Promise((r) => setTimeout(r, 20));
    return `hold-${customerId}-${cents}`;
  },
};

const desk = new TicketDesk(new Inventory([["GA-2030-06-01", 2]]), payments);
const results = await Promise.allSettled([
  desk.reserve({ customerId: "alice" }, "GA-2030-06-01", 2),
  desk.reserve({ customerId: "bob" }, "GA-2030-06-01", 2),
]);
console.log(results.map((r) => (r.status === "fulfilled" ? r.value.customerId : String(r.reason))));
// [ 'alice', 'Error: Sold out: GA-2030-06-01' ]
console.log(desk.reservations().length); // 1, and callers get a copy
```

क्या बदला:

- **एक स्वामी, परमाणु operations।** `Inventory` एकमात्र कोड है जो गिनतियों को छूता है, और `tryTake` एक synchronous चरण में जाँचता और घटाता है। `await` अब stock पहले ही लिए जाने के बाद बैठता है, payment विफल होने पर एक क्षतिपूरक `giveBack` के साथ। एक threaded भाषा में, वही class अपने methods को एक lock के साथ सुरक्षित करेगी, जो [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/) pattern है।
- **कोई परिवेशी संदर्भ नहीं।** ग्राहक एक parameter के रूप में यात्रा करता है। जब एक parameter को कई परतों से पिरोना अव्यावहारिक है, तो Node के `AsyncLocalStorage` या thread-local storage जैसे प्रति-task तंत्र का उपयोग करें, कभी एक module variable नहीं।
- **सीमा पर अपरिवर्तनीय मान।** आरक्षण जमे [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/) हैं, और collections प्रतियों के रूप में लौटाए जाते हैं। callers बिना समन्वय के स्वतंत्र रूप से पढ़ सकते हैं। read-भारी collections के लिए, [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/) हर read पर कॉपी किए बिना वही गारंटी देता है।

यह एक process के अंदर race ठीक करता है। एक बार आप दो instances चलाते हैं, in-memory stock ग़लत है चाहे आप इसे कितनी सावधानी से सुरक्षित करें, क्योंकि हर instance की अपनी प्रति है। साझा स्थिति को उस सिस्टम पर ले जाएँ जो इसका समन्वय करने के लिए बना है, और update को सशर्त बनाएँ:

```typescript
interface Sql { query(text: string, params: unknown[]): Promise<{ rowCount: number | null }> }

export async function tryTakeInDb(db: Sql, sku: string, quantity: number): Promise<boolean> {
  const result = await db.query(
    "UPDATE ticket_stock SET on_hand = on_hand - $1 WHERE sku = $2 AND on_hand >= $1",
    [quantity, sku],
  );
  return result.rowCount === 1;
}
```

database जाँच और घटाव को एक परमाणु statement के रूप में करता है। उन updates के लिए जिन्हें पहले एक read चाहिए, version columns और [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/) का उपयोग करें। जटिल invariants और कई लेखकों वाली स्थिति के लिए, [एक्टर मॉडल](../एक्टर-मॉडल/) पर विचार करें: एक actor स्थिति का स्वामी है और एक समय में एक संदेश संसाधित करता है, इसलिए स्थिति कभी साझा नहीं होती, केवल संदेश।

## कब उपयोग करें

shared mutable state कभी-कभी सही उपकरण है, जब तक यह जानबूझकर, स्वामित्व वाला, और समन्वित है:

- **प्रदर्शन-महत्वपूर्ण डेटा संरचनाएँ।** रनटाइम और डेटाबेस के अंदर समवर्ती कतारें, कैश, और काउंटर जानबूझकर मेमोरी साझा करते हैं, विशेषज्ञों द्वारा एटॉमिक्स और सावधान मेमोरी-क्रम तर्क के साथ बनाए गए (जावा का समवर्ती पैकेज प्रामाणिक उदाहरण है)। अपना बनाने के बजाय इन लाइब्रेरी का उपयोग करें।
- **समानांतर संख्यात्मक काम।** वर्कर जो एक बड़े बफ़र को असंयुक्त क्षेत्रों में विभाजित करते हैं (उदाहरण के लिए जावास्क्रिप्ट में एटॉमिक्स के साथ साझा ऐरे बफ़र) गीगाबाइट डेटा कॉपी करने से बचते हैं। हर क्षेत्र में अभी भी एक समय में ठीक एक लेखक है।
- **प्रोसेस-व्यापी, ज़्यादातर-पढ़ने वाला कॉन्फ़िगरेशन और कैश** जो स्टार्टअप पर एक बार लिखे जाते हैं, या एक परमाणु संदर्भ स्वैप के साथ पूरी तरह बदले जाते हैं, ताकि पाठक हमेशा एक पूर्ण संस्करण देखें।
- **एकल-थ्रेडेड टूल और स्क्रिप्ट** जहाँ कुछ भी समवर्ती रूप से नहीं चलता। तब आपके पास, अधिकतम, हल्के [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/) और [ग्लोबल डेटा](../ग्लोबल-डेटा/) स्मेल हैं।

## कब उपयोग न करें

- **प्रति-अनुरोध या प्रति-user data के लिए।** वर्तमान user, tenant, locale, और transaction parameters या task-local संदर्भ में होने चाहिए, कभी module variables या singletons में नहीं।
- **जब एक जाँच और एक update एक `await` या एक lock रिलीज़ तक फैलते हैं।** जोड़ी को परमाणु बनाएँ या विफलता की क्षतिपूर्ति करें।
- **जब data को instances में सही होना चाहिए।** एक क्षैतिज रूप से scaled सर्विस में in-memory स्थिति अधिक से अधिक एक cache है; सत्य के स्रोत को transactions या सशर्त updates वाले एक store में रखें।
- **जब आप आंतरिक collections या objects लौटाते हैं।** प्रतियाँ या अपरिवर्तनीय views लौटाएँ।
- **जब आप स्वामी का नाम नहीं ले सकते।** अगर कोई नहीं बता सकता कि किस घटक को data बदलने की अनुमति है, तो डिज़ाइन को एक lock से पहले एक स्वामी चाहिए।

## संबंधित पैटर्न

- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): कई स्थानों से बदले data का code smell; shared mutable state इसमें concurrency जोड़ता है।
- [ग्लोबल डेटा](../ग्लोबल-डेटा/): कहीं से भी पहुँचने योग्य data का smell, shared mutable state का एक सामान्य वाहक।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): जो स्थिति बदल नहीं सकती उसे बिना समन्वय के साझा किया जा सकता है।
- [एक्टर मॉडल](../एक्टर-मॉडल/): स्थिति के हर टुकड़े को एक स्वामी देकर साझा करने से बचता है जो संदेशों को क्रमिक रूप से संसाधित करता है।
- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): एक object के methods को एक lock के साथ सुरक्षित करके पहुँच का समन्वय करता है।
- [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/): कई पाठकों को एक मान साझा करने देता है जबकि लेखक निजी प्रतियों पर काम करते हैं।
- [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/): commit समय पर साझा data में परस्पर विरोधी updates का पता लगाता है।
- [सिंगलटन](../सिंगलटन/): आकस्मिक shared mutable state का एक बार-बार घर।

## संदर्भ और आगे पढ़ने के लिए

- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006। thread safety, atomicity, दृश्यता, और असुरक्षित साझाकरण को ठीक करने के तीन तरीके। <https://jcip.net/>
- Maurice Herlihy और Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008। linearizability और समवर्ती data संरचनाओं का सिद्धांत।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Mutable Data और Global Data smells। <https://refactoring.com/>
- Martin Fowler, “Aliasing Bug”, martinfowler.com। <https://martinfowler.com/bliki/AliasingBug.html>
- Ben Moseley और Peter Marks, “Out of the Tar Pit”, 2006। तर्क देता है कि परिवर्तनशील स्थिति आकस्मिक जटिलता का मुख्य स्रोत है।
- Steve Klabnik और Carol Nichols, *The Rust Programming Language*, अध्याय “Fearless Concurrency”। ownership नियम compile समय पर data races को कैसे रोकते हैं। <https://doc.rust-lang.org/book/ch16-00-concurrency.html>
- Node.js दस्तावेज़ीकरण, “Asynchronous context tracking” (`AsyncLocalStorage`)। <https://nodejs.org/api/async_context.html>
- MDN Web Docs, “SharedArrayBuffer”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer>
- Wikipedia, “Thread safety”। <https://en.wikipedia.org/wiki/Thread_safety>
