---
title: सिग्नल
slug: सिग्नल
category: user-interface
kind: pattern
summary: state को reactive cells में रखें जो दर्ज करते हैं कि उन्हें कौन पढ़ता है, ताकि व्युत्पन्न मान और दुष्प्रभाव स्वचालित रूप से फिर से गणना हों, और केवल वहीं जहाँ कुछ वास्तव में बदला।
aliases:
  - सिग्नल्स
  - संकेत
  - सूक्ष्म-स्तरीय प्रतिक्रियाशीलता
  - रिएक्टिव प्रिमिटिव्स
  - ऑब्ज़र्वेबल्स
  - Signals
  - Fine-Grained Reactivity
  - Reactive Primitives
  - Observables (Knockout
  - MobX)
tags:
  - reactivity
  - state-management
  - frontend
  - dependency-tracking
related:
  - ऑब्ज़र्वर
  - मेमोइज़ेशन
  - लेज़ी-इवैल्यूएशन
  - मॉडल-व्यू-व्यूमॉडल
  - फ़्लक्स
  - मॉडल-व्यू-अपडेट
  - प्रोवाइडर
---
# सिग्नल

## सारांश

एक signal एक मान container है जो जानता है कि कौन इस पर निर्भर है। एक गणना के अंदर एक signal पढ़ना स्वचालित रूप से उस गणना को subscribe कराता है; signal लिखना हर आश्रित को पुराना चिह्नित करता है। व्युत्पन्न मान (computeds) पढ़े जाने पर आलस्य से फिर से गणना करते हैं, और दुष्प्रभाव (effects) बदलाव के बाद फिर से चलते हैं, हर एक केवल उसी को छूता है जो बदली state पर निर्भर है। परिणाम एकल मानों की सूक्ष्मता पर [reactive programming](https://en.wikipedia.org/wiki/Reactive_programming) है: एक cart मात्रा बदलें और ठीक subtotal, total, और उन्हें दिखाने वाले तीन text nodes अद्यतन होते हैं, बाक़ी पृष्ठ की कोई diffing नहीं।

## अन्य नाम

सूक्ष्म-स्तरीय प्रतिक्रियाशीलता (Fine-grained reactivity); रिएक्टिव प्रिमिटिव्स; ऑब्ज़र्वेबल्स और कंप्यूटेड ऑब्ज़र्वेबल्स (नॉकआउट, मोबएक्स); रेफ़्स और कंप्यूटेड (व्यू); रून्स (स्वेल्ट 5)। “signal” नाम S.js और Solid द्वारा लोकप्रिय हुआ, फिर Preact, Angular, Qwik, और TC39 प्रस्ताव द्वारा अपनाया गया।

## उद्देश्य

आपको state और इससे व्युत्पन्न मानों को एक बार घोषित करने दें, और सिस्टम state बदलने पर सब कुछ सुसंगत और न्यूनतम रूप से अद्यतन रखे, बिना हाथ से subscribe, unsubscribe, या यह तय किए कि क्या फिर से render करना है।

## समस्या

एक checkout पृष्ठ एक cart दिखाता है: मात्रा steppers के साथ line items, एक subtotal, एक coupon code से एक छूट, shipping जो $75 से ऊपर मुफ़्त हो जाती है, shipping राज्य पर आधारित tax, और एक total। यह “Place order” बटन को भी केवल तब सक्षम करता है जब cart ख़ाली न हो और पता वैध हो।

पहला कार्यान्वयन state को सादे variables में रखता है और, हर बदलाव के बाद, `renderCart()` बुलाता है, जो सब कुछ फिर से गणना करता है और पूरा सारांश panel फिर से लिखता है। यह panel बढ़ने तक काम करता है: एक मात्रा बदलना अब चालीस line items फिर से render करता है, coupon field में focus reset करता है, और shipping banner पर एक CSS transition फिर से शुरू करता है। टीम हाथ से अद्यतनों पर स्विच करती है: हर handler ठीक वही अद्यतन करता है जो यह प्रभावित करता है। दो महीने बाद, shipping राज्य का handler free-shipping banner ताज़ा करना भूल जाता है, coupon handler दो बार tax की फिर से गणना करता है, और एक मात्रा बदलाव संक्षेप में नए subtotal और पुरानी छूट से गणना किया एक total दिखाता है। हर bug छोटा है; bugs का पैटर्न संरचनात्मक है।

हाथ से अद्यतनों के लिए हर लेखक को हर पाठक को जानना होता है। पूरे-panel का फिर से rendering उस ज्ञान से बचता है ज़रूरत से कहीं अधिक काम करने की क़ीमत पर। आप जो चाहते हैं वह यह है कि हर मान अपने पाठकों को जाने, ताकि सिस्टम ठीक उन्हें अद्यतन कर सके।

## संदर्भ और प्रभावी कारक

- **व्युत्पन्न state हर जगह है।** totals, सत्यापन, फ़िल्टर की गई सूचियाँ, और सक्षम flags सभी दूसरी state के फ़ंक्शन हैं।
- **संगति मायने रखती है।** interface के किसी भी हिस्से को कभी आधे-अद्यतन इनपुट से गणना किया एक total नहीं दिखाना चाहिए (एक “glitch”)।
- **अद्यतन लागत बदलाव आकार से मेल खानी चाहिए।** एक मान बदलना सब कुछ फिर से render नहीं करना चाहिए।
- **निर्भरताएँ गतिशील हैं।** tax shipping राज्य पर निर्भर है या नहीं यह इस पर निर्भर हो सकता है कि order ship होता भी है या नहीं; स्थिर subscription सूचियाँ इसे ग़लत करती हैं।
- **लेखकों को पाठक नहीं जानने चाहिए।** total का एक नया प्रदर्शन जोड़ने के लिए cart बदलने वाले हर handler को संपादित करना नहीं पड़ना चाहिए।
- **Debuggability।** अंतर्निहित, स्वचालित निर्भरता tracking सुविधाजनक है और जब कुछ अप्रत्याशित रूप से अद्यतन होता है या होने में विफल होता है तो ट्रेस करना कठिन हो सकता है।

## समाधान

state को तीन प्रकार के nodes वाले एक graph के रूप में मॉडल करें:

- **Signals** (स्रोत): एक मान रखते हैं। एक tracking context के अंदर `.value` पढ़ना एक निर्भरता दर्ज करता है; इसे लिखना आश्रितों को सूचित करता है अगर मान वास्तव में बदला।
- **Computeds** (व्युत्पन्न मान): signals और दूसरे computeds का एक शुद्ध फ़ंक्शन। वे अपना परिणाम cache करते हैं, गणना करते समय जो भी पढ़ते हैं उसे ट्रैक करते हैं, और एक निर्भरता बदलने पर पुराने चिह्नित होते हैं। वे केवल पुराने रहते पढ़े जाने पर फिर से गणना करते हैं, इसलिए अनुपयोगी व्युत्पत्तियों की कोई लागत नहीं।
- **Effects** (sinks): DOM अद्यतन करना, logging, या सहेजना जैसे दुष्प्रभाव। वे जो पढ़ते हैं उसे ट्रैक करते हैं, और अपनी निर्भरताएँ बदलने के बाद फिर से चलते हैं।

निर्भरता tracking एक वैश्विक “वर्तमान observer” के ज़रिए काम करती है। जब एक computed या effect चलता है, यह स्वयं को वर्तमान observer के रूप में सेट करता है; उस run के दौरान पढ़ा हर signal observer को अपने subscriber सेट में जोड़ता है। हर फिर से run से पहले, observer अपने पुराने subscriptions छोड़ता है, इसलिए निर्भरताएँ हमेशा वही हैं जो पिछली बार वास्तव में पढ़ी गईं, जो सशर्त तर्क को सही ढंग से संभालता है।

अद्यतन एक push-pull दृष्टिकोण उपयोग करते हैं। एक write graph से होकर एक “पुराना” चिह्न धकेलता है और प्रभावित effects को queue करता है। फिर effects चलते हैं और ताज़ा मान खींचते हैं, और हर पुराना computed अधिकतम एक बार फिर से गणना करता है। क्योंकि effects केवल चिह्नित करना समाप्त होने के बाद चलते हैं, वे कभी पुराने और नए मानों का मिश्रण नहीं देखते; signal libraries इसी तरह glitch-मुक्त अद्यतन प्राप्त करती हैं। production libraries version संख्याएँ या समानता जाँचें जोड़ती हैं ताकि एक computed जिसका परिणाम नहीं बदला अपने आश्रितों को न जगाए, और वे फिर से गणना को graph के [topological क्रम](https://en.wikipedia.org/wiki/Topological_sorting) से क्रमबद्ध करती हैं।

signals [ऑब्ज़र्वर](../ऑब्ज़र्वर/) का एक परिष्करण हैं, दो मायने रखने वाले अंतरों के साथ: subscription स्वचालित है (पढ़ना subscribe करना है), और व्युत्पन्न मान प्रथम-श्रेणी, cached, और आलस्य से मूल्यांकित हैं, जो स्वचालित invalidation के साथ [मेमोइज़ेशन](../मेमोइज़ेशन/) है। वे RxJS जैसी stream libraries से भिन्न हैं, जो समय के साथ घटनाओं के अनुक्रमों को मॉडल करती हैं, जबकि एक signal का हमेशा एक वर्तमान मान होता है। वे [फ़्लक्स](../फ़्लक्स/) और [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/) से भिन्न हैं, जो हर बदलाव को एक केंद्रीय dispatcher या update फ़ंक्शन से होकर route करते हैं और नई state से फिर से render करते हैं; signals बदलावों को graph से होकर स्थानीय रूप से फैलने देते हैं।

## संरचना

```mermaid
flowchart LR
    items["signal: items"] --> subtotal["computed: subtotal"]
    coupon["signal: coupon"] --> discount["computed: discount"]
    subtotal --> discount
    subtotal --> shipping["computed: shipping"]
    subtotal --> total["computed: total"]
    discount --> total
    shipping --> total
    total --> totalText["effect: render total"]
    shipping --> banner["effect: free-shipping banner"]
    items --> button["effect: enable Place order"]
```

signals बाईं ओर, computeds बीच में, effects दाईं ओर बैठते हैं। `items` बदलना `subtotal`, `discount`, `shipping`, और `total` को पुराना चिह्नित करता है और उन पर निर्भर तीन effects को queue करता है। जब effects चलते हैं, `total` `subtotal` को एक बार खींचता है भले ही यह दो पथों से इस तक पहुँचता है (graph में “हीरा”), और जो effects `items` पर निर्भर नहीं वे कभी नहीं चलते।

## उदाहरण

लगभग 100 पंक्तियों में एक संक्षिप्त signal कार्यान्वयन, उसके बाद इस पर बना checkout cart। यह signals, आलसी computeds, cleanup के साथ effects, और batching का समर्थन करता है। वास्तविक libraries समानता cut-offs, चक्र पहचान, और बेहतर scheduling जोड़ती हैं, लेकिन मुख्य यांत्रिकी ये हैं।

```typescript
interface Source { observers: Set<Observer> }
interface Observer { sources: Set<Source>; markStale(): void }

let currentObserver: Observer | null = null;
let batchDepth = 0;
let flushing = false;
const queuedEffects = new Set<EffectNode>();

function track(source: Source): void {
  if (!currentObserver) return;
  source.observers.add(currentObserver);
  currentObserver.sources.add(source);
}

function notify(source: Source): void {
  for (const observer of [...source.observers]) observer.markStale();
}

function untrackAll(observer: Observer): void {
  for (const source of observer.sources) source.observers.delete(observer);
  observer.sources.clear();
}

function runTracked<T>(observer: Observer, fn: () => T): T {
  untrackAll(observer); // dependencies are re-discovered on every run
  const previous = currentObserver;
  currentObserver = observer;
  try {
    return fn();
  } finally {
    currentObserver = previous;
  }
}

export interface ReadonlySignal<T> { readonly value: T; peek(): T }
export interface Signal<T> extends ReadonlySignal<T> { value: T }

class SignalNode<T> implements Source, Signal<T> {
  readonly observers = new Set<Observer>();
  constructor(private current: T) {}
  get value(): T { track(this); return this.current; }
  set value(next: T) {
    if (Object.is(next, this.current)) return;
    this.current = next;
    batch(() => notify(this));
  }
  peek(): T { return this.current; }
}

class ComputedNode<T> implements Source, Observer, ReadonlySignal<T> {
  readonly observers = new Set<Observer>();
  readonly sources = new Set<Source>();
  private stale = true;
  private cached: T | undefined;
  constructor(private readonly compute: () => T) {}
  markStale(): void {
    if (this.stale) return;
    this.stale = true;
    notify(this);
  }
  get value(): T { track(this); return this.peek(); }
  peek(): T {
    if (this.stale) {
      this.cached = runTracked(this, this.compute);
      this.stale = false;
    }
    return this.cached as T;
  }
}

class EffectNode implements Observer {
  readonly sources = new Set<Source>();
  private cleanup: (() => void) | undefined;
  private disposed = false;
  constructor(private readonly fn: () => void | (() => void)) {}
  markStale(): void { if (!this.disposed) queuedEffects.add(this); }
  run(): void {
    if (this.disposed) return;
    this.cleanup?.();
    const result = runTracked(this, this.fn);
    this.cleanup = typeof result === "function" ? result : undefined;
  }
  dispose(): void {
    this.disposed = true;
    this.cleanup?.();
    untrackAll(this);
    queuedEffects.delete(this);
  }
}

function flushEffects(): void {
  if (flushing) return; // the outer loop will pick up newly queued effects
  flushing = true;
  try {
    while (queuedEffects.size > 0) {
      const effects = [...queuedEffects];
      queuedEffects.clear();
      for (const effect of effects) effect.run();
    }
  } finally {
    flushing = false;
  }
}

export function batch<T>(fn: () => T): T {
  batchDepth++;
  try {
    return fn();
  } finally {
    if (--batchDepth === 0) flushEffects();
  }
}

export function signal<T>(initial: T): Signal<T> {
  return new SignalNode(initial);
}

export function computed<T>(fn: () => T): ReadonlySignal<T> {
  return new ComputedNode(fn);
}

export function effect(fn: () => void | (() => void)): () => void {
  const node = new EffectNode(fn);
  node.run();
  return () => node.dispose();
}
```

cart अपनी state और व्युत्पत्तियाँ एक बार घोषित करता है। effects व्यक्तिगत मानों को व्यक्तिगत DOM nodes से बाँधते हैं, इसलिए एक मात्रा बदलाव केवल उस पाठ को छूता है जो एक बदली संख्या दिखाता है।

```typescript
interface LineItem { sku: string; name: string; unitCents: number; quantity: number }
interface Coupon { code: string; percentOff: number }

const FREE_SHIPPING_CENTS = 7_500;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

const items = signal<readonly LineItem[]>([
  { sku: "TENT-2P", name: "Two-person tent", unitCents: 18_900, quantity: 1 },
  { sku: "MUG-TI", name: "Titanium mug", unitCents: 2_400, quantity: 2 },
]);
const coupon = signal<Coupon | null>(null);
const addressValid = signal(false);

const subtotal = computed(() => items.value.reduce((sum, i) => sum + i.unitCents * i.quantity, 0));
const discount = computed(() => {
  const c = coupon.value;
  return c ? Math.round((subtotal.value * c.percentOff) / 100) : 0;
});
const shipping = computed(() => (subtotal.value - discount.value >= FREE_SHIPPING_CENTS ? 0 : 899));
const total = computed(() => subtotal.value - discount.value + shipping.value);
const canPlaceOrder = computed(() => items.value.length > 0 && addressValid.value);

function bindText(selector: string, source: ReadonlySignal<number>): () => void {
  const node = document.querySelector(selector);
  if (!node) throw new Error(`missing ${selector}`);
  return effect(() => {
    node.textContent = usd.format(source.value / 100);
  });
}

bindText("#subtotal", subtotal);
bindText("#discount", discount);
bindText("#total", total);

effect(() => {
  const banner = document.querySelector<HTMLElement>("#free-shipping");
  if (banner) banner.hidden = shipping.value !== 0;
});

effect(() => {
  const button = document.querySelector<HTMLButtonElement>("#place-order");
  if (button) button.disabled = !canPlaceOrder.value;
});

export function setQuantity(sku: string, quantity: number): void {
  items.value = items.value
    .map((i) => (i.sku === sku ? { ...i, quantity } : i))
    .filter((i) => i.quantity > 0);
}

export function applyCouponAndAddress(code: string, percentOff: number): void {
  // One batch: effects run once, after both writes, and never see half the change.
  batch(() => {
    coupon.value = { code, percentOff };
    addressValid.value = true;
  });
}

setQuantity("MUG-TI", 3);
```

ध्यान दें कि `items` को बदलने के बजाय एक नए array से प्रतिस्थापित किया जाता है। signal `Object.is` से तुलना करता है, इसलिए in-place परिवर्तन अनदेखा रह जाएगा; अपरिवर्तनीय अद्यतन (या एक deep-reactive store) अनुबंध का हिस्सा हैं।

## कब उपयोग करें

- बहुत सारी व्युत्पन्न state वाले interfaces: सत्यापन वाले forms, carts और pricing, dashboards, editors, spreadsheets।
- बार-बार, छोटे अद्यतन जहाँ एक पूरे घटक tree को फिर से render करना बहुत महँगा है, जैसे live डेटा, drag अंतःक्रियाएँ, और state द्वारा संचालित animations।
- आप चाहते हैं कि घटक और modules एक केंद्रीय dispatcher के बिना, और हाथ से subscribe और unsubscribe कोड के बिना state साझा करें।
- आपका framework signals पर बना है (Solid, Preact Signals, Angular, Vue, Svelte 5, Qwik); ऊपर एक और state सिस्टम परतबद्ध करने के बजाय इसके primitives उपयोग करें।
- आपको व्युत्पन्न मानों के लिए संगति गारंटी चाहिए: आधे-लागू बदलावों से गणना की कोई दृश्य state नहीं।

## कब उपयोग न करें

- कम साझा या व्युत्पन्न state वाली सरल screens, जहाँ स्थानीय घटक state और फिर से rendering पर्याप्त तेज़ हैं।
- जब टीम हर state बदलाव के एक स्पष्ट, फिर से चलाने योग्य log को महत्व देती है (time-travel debugging, उपयोगकर्ता actions का audit)। [फ़्लक्स](../फ़्लक्स/) या [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/) हर बदलाव को एक स्पष्ट संदेश बनाते हैं।
- समय semantics के साथ event streams मॉडल करना (debouncing, windowing, स्रोत मिलाना)। एक signal एक वर्तमान मान रखता है; समय आयाम के लिए एक stream library या [डिबाउंस और थ्रॉटल](../डिबाउंस-और-थ्रॉटल/) उपयोग करें।
- एक ऐसे framework के अंदर जिसका rendering मॉडल इसके लिए नहीं बना। एक फिर से render-आधारित framework पर signals जोड़ना सत्य के दो प्रतिस्पर्धी स्रोत बना सकता है।
- जब कोड nested objects को in-place बदलने पर भारी निर्भर है और आप अपरिवर्तनीय अद्यतन या एक deep-reactive store नहीं अपना सकते।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अद्यतन केवल उसे छूते हैं जो बदलाव पर निर्भर है | अंतर्निहित निर्भरताएँ स्पष्ट subscriptions से ट्रेस करने में कठिन हैं |
| व्युत्पन्न मान स्वचालित रूप से सुसंगत, glitch-मुक्त रहते हैं | एक tracking context के बाहर पढ़ना चुपचाप subscribe नहीं करता |
| आलसी computeds की तब तक कोई लागत नहीं जब तक कुछ उन्हें न पढ़े | signals में लिखने वाले effects loops और अद्यतन झरने बना सकते हैं |
| लेखकों को कभी पाठक जानने की ज़रूरत नहीं | समानता semantics लोगों को चौंकाती हैं (परिवर्तन अनदेखे रह जाते हैं) |
| गतिशील निर्भरताएँ सशर्त तर्क को सही संभालती हैं | अगर effects अपने मालिकों के साथ dispose न हों तो memory leaks |

केंद्रीय तनाव स्वचालित और स्पष्ट के बीच है। signals आपके लिए निर्भरताएँ ट्रैक करके bugs की एक पूरी श्रेणी (भूले अद्यतन, दोहरी फिर से गणना, असंगत व्युत्पन्न state) हटाते हैं, और बदले में डेटा का प्रवाह केवल run time पर दिखता है। जब कुछ अप्रत्याशित रूप से अद्यतन होता है, आप कोड को ऊपर से नीचे पढ़ने के बजाय graph debug करते हैं। graph को उथला और अच्छी तरह नामित रखें, दुष्प्रभावों को स्पष्ट स्वामित्व वाले कम संख्या के effects में रखें, और दूसरे signals लिखने वाले effects पर computeds को प्राथमिकता दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **effects पर computeds को प्राथमिकता दें।** `computed` से मान व्युत्पन्न करें; effects को बाहरी दुनिया (DOM, storage, network) के साथ सीमा के लिए आरक्षित करें। एक signal लिखने वाला effect loops का एक आम स्रोत है।
- **effects के मालिक बनें और उन्हें dispose करें।** हर effect को एक घटक या scope से बाँधें जो इसे dispose करता है, वरना subscriptions उन elements से अधिक जीते हैं जिन्हें वे अद्यतन करते हैं। frameworks यह ownership trees के ज़रिए करते हैं।
- **untracked पढ़ने के लिए `peek` उपयोग करें।** subscribe किए बिना पढ़ना event handlers में और उन मानों के लिए उपयोगी है जिन्हें फिर से runs ट्रिगर नहीं करने चाहिए।
- **संबंधित writes को batch करें।** साथ होने वाले writes को समूहित करें ताकि effects एक बार चलें और एक सुसंगत state देखें।
- **समानता cut-offs।** production कार्यान्वयन तब प्रसार रोकते हैं जब एक computed का नया मान पुराने के बराबर हो; ऊपर के खिलौना कार्यान्वयन को किसी वास्तविक चीज़ के लिए उपयोग करने से पहले इसे जोड़ें।
- **Async डेटा।** signals synchronous हैं। fetches को एक resource अमूर्तता में लपेटें जो loading, त्रुटि, और मान को signals के रूप में उजागर करे, और पुराने अनुरोध रद्द करें।
- **graph परखें, DOM नहीं।** computeds signals के शुद्ध फ़ंक्शन हैं: इनपुट सेट करें, outputs पढ़ें, कोई rendering ज़रूरी नहीं।

## ज्ञात उपयोग

- नॉकआउट (2010) ने एक [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/) setting में, स्वचालित निर्भरता tracking के साथ observables और computed observables को मुख्यधारा web development में प्रस्तुत किया।
- मोबएक्स वही मॉडल application state पर लागू करता है, आमतौर पर React के साथ।
- एस.जेएस और Solid ने “signals” को मानक शब्द बनाया और एक renderer बनाया जो उनसे सीधे DOM nodes अद्यतन करता है, बिना किसी virtual DOM के।
- व्यू के `ref` और `computed`, Preact Signals, Angular signals, Svelte 5 runes, और Qwik सभी signal-शैली प्रतिक्रियाशीलता पर बनते हैं।
- जावास्क्रिप्ट में signals जोड़ने का एक TC39 प्रस्ताव 2024 में Stage 1 पर पहुँचा, frameworks को एक साझा, अंतर-संचालनीय कोर देने के लक्ष्य से।

## संबंधित पैटर्न

- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): अंतर्निहित subscription विचार; signals subscription को स्वचालित बनाते हैं और cached व्युत्पत्तियाँ जोड़ते हैं।
- [मेमोइज़ेशन](../मेमोइज़ेशन/): computeds memoized फ़ंक्शन हैं जिनका cache निर्भरता tracking द्वारा अमान्य किया जाता है।
- [लेज़ी इवैल्यूएशन](../लेज़ी-इवैल्यूएशन/): computeds केवल पढ़े जाने पर मूल्यांकित होते हैं, इसलिए अनुपयोगी व्युत्पत्तियों की कोई लागत नहीं।
- [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/): observables से बने view models signal-शैली प्रतिक्रियाशीलता का पहला व्यापक उपयोग थे।
- [फ़्लक्स](../फ़्लक्स/): एक dispatcher और store के ज़रिए बदलावों को केंद्रीकृत करता है; signals बदलाव प्रसार को एक graph से होकर वितरित करते हैं।
- [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/): हर संदेश के बाद एक अकेली state से view की फिर से गणना करता है; signals केवल प्रभावित हिस्से अद्यतन करते हैं।
- [प्रोवाइडर](../प्रोवाइडर/): घटकों के एक subtree को साझा signals सौंपने का एक आम तरीक़ा।

## संदर्भ और आगे पढ़ने के लिए

- TC39, “Signals” प्रस्ताव repository (Stage 1)। <https://github.com/tc39/proposal-signals>
- Solid दस्तावेज़ीकरण, “Reactivity”। <https://docs.solidjs.com/concepts/reactivity>
- Ryan Carniato, “A Hands-on Introduction to Fine-Grained Reactivity”, DEV Community। <https://dev.to/ryansolid/a-hands-on-introduction-to-fine-grained-reactivity-3ndf>
- Angular दस्तावेज़ीकरण, “Signals”। <https://angular.dev/guide/signals>
- Preact दस्तावेज़ीकरण, “Signals”। <https://preactjs.com/guide/v10/signals/>
- Vue.js दस्तावेज़ीकरण, “Reactivity in Depth”। <https://vuejs.org/guide/extras/reactivity-in-depth.html>
- Knockout दस्तावेज़ीकरण, “Observables”। <https://knockoutjs.com/documentation/observables.html>
- Adam Haile, S.js repository। <https://github.com/adamhaile/S>
- MobX दस्तावेज़ीकरण। <https://mobx.js.org/README.html>
- Wikipedia, “Reactive programming”। <https://en.wikipedia.org/wiki/Reactive_programming>
