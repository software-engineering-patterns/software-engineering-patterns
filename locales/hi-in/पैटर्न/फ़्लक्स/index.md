---
title: फ़्लक्स
slug: फ़्लक्स
category: user-interface
kind: pattern
summary: client-पक्ष state में हर बदलाव को एक सादे action object के रूप में एक अकेले dispatcher के ज़रिए route करें, ताकि डेटा actions से stores से views तक एक दिशा में बहे।
aliases:
  - फ़्लक्स
  - फ़्लक्स आर्किटेक्चर
  - एकदिशीय डेटा प्रवाह
  - Flux
  - Flux Architecture
  - Unidirectional Data Flow
tags:
  - react
  - state-management
  - unidirectional-data-flow
  - front-end
related:
  - मॉडल-व्यू-कंट्रोलर
  - मॉडल-व्यू-अपडेट
  - रिड्यूसर
  - ऑब्ज़र्वर
  - कमांड
  - मीडिएटर
  - इवेंट-सोर्सिंग
  - प्रोवाइडर
---
# फ़्लक्स

## सारांश

Flux client-पक्ष उपयोगकर्ता interfaces के लिए एक application architecture है जिसमें state बदलाव केवल एक दिशा में यात्रा करते हैं: एक view या एक server response एक action बनाता है, एक अकेला dispatcher उस action को हर store को सौंपता है, stores स्वयं को अद्यतन करते हैं, और views stores से फिर से render होते हैं। views कभी सीधे stores में नहीं लिखते, और stores कभी एक-दूसरे के setters नहीं बुलाते। Facebook ने इसे 2014 में React के साथ प्रस्तुत किया, और इसने लगभग हर बाद की state library को आकार दिया, सबसे स्पष्ट रूप से Redux को।

## अन्य नाम

फ़्लक्स आर्किटेक्चर (Flux Architecture)। कई लोग “[unidirectional data flow](https://en.wikipedia.org/wiki/Unidirectional_data_flow)” को एक ढीले पर्याय के रूप में उपयोग करते हैं, हालाँकि वह वाक्यांश [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/) और Redux जैसे संबंधित डिज़ाइनों को भी कवर करता है।

## उद्देश्य

client-पक्ष state के बदलने के तरीक़े को पूर्वानुमेय और ट्रेस करने योग्य बनाएँ, हर बदलाव को एक जगह से, एक दिशा में, जो हुआ उसके एक सादे डेटा वर्णन के रूप में गुज़ारकर।

## समस्या

एक online store के web client की कल्पना करें। header में एक cart badge item गिनती दिखाता है। product पृष्ठ “3 left in stock” दिखाता है। एक mini-cart drawer मूल्यों के साथ line items सूचीबद्ध करता है। एक promotions banner “Free shipping unlocked” कहता है जब subtotal $75 पार करता है।

पहले संस्करण में, हर widget एक छोटे model object का स्वामी है, और models एक-दूसरे से बात करते हैं। जब आप “Add to cart” click करते हैं, product view `cartModel.add(item)` बुलाता है। cart model स्वयं को अद्यतन करता है और header को सूचित करता है। यह `inventoryModel.reserve(sku)` भी बुलाता है, जो product पृष्ठ को सूचित करता है। promotions model cart model को सुनता है और banner की फिर से गणना करता है, जो कभी-कभी एक discount पंक्ति लागू करने के लिए वापस cart में कॉल करता है, जो फिर से header को सूचित करता है।

यह पैमाने पर classic two-way [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/) wiring है, और यह परिचित तरीक़ों से टूटता है। एक bug रिपोर्ट कहती है कि badge कभी-कभी 2 दिखाता है जबकि drawer 3 दिखाता है। क्यों जानने के लिए, आपको चार models में [observer](https://en.wikipedia.org/wiki/Observer_pattern) callbacks के एक जाल को ट्रेस करना पड़ता है, और उन callbacks का क्रम इस पर निर्भर है कि किसने पहले subscribe किया। एक promotion जो एक cart अद्यतन ट्रिगर करता है जो एक और promotion जाँच ट्रिगर करता है loop कर सकता है। कोई सरल प्रश्न “क्या बदला, और क्यों?” का उत्तर नहीं दे सकता क्योंकि बदलावों का कोई नाम नहीं: वे बस कोड में बिखरी method कॉलें हैं।

Facebook ने अपनी unread-message गिनती के साथ ठीक इसी तरह की परेशानी का वर्णन किया, जो उपयोगकर्ताओं के अपने संदेश पढ़ लेने के बाद फिर से दिखती रही। सुधार एक चतुर model नहीं था। यह एक नियम था कि बदलाव कैसे बह सकते हैं।

## संदर्भ और प्रभावी कारक

- **कई views ओवरलैप होते डेटा पर निर्भर हैं।** cart गिनती, subtotal, और stock स्तर एक साथ कई जगहों पर दिखते हैं और उन्हें सहमत होना चाहिए।
- **बदलाव कई स्रोतों से आते हैं।** उपयोगकर्ता clicks, server responses, WebSocket pushes, और timers सभी state बदलते हैं।
- **क्रमिक अद्यतनों के बारे में तर्क करना कठिन है।** जब models दूसरे models को अद्यतन करते हैं, तो अंतिम state callback क्रम पर निर्भर है।
- **debugging को एक कथा चाहिए।** आप नामित events का एक log चाहते हैं जो समझाए कि screen अपनी वर्तमान state तक कैसे पहुँची।
- **कुछ state दूसरी state पर निर्भर है।** shipping लागत cart subtotal पर निर्भर है, इसलिए इसका store cart store के बाद अद्यतन होना चाहिए।
- **औपचारिकता की एक लागत है।** हर बदलाव को अब एक action प्रकार, एक dispatch, और एक handler चाहिए। एक छोटे form के लिए यह कम लाभ के साथ overhead है।

## समाधान

“एक बदलाव का वर्णन” को “एक बदलाव लागू करने” से अलग करें, और हर बदलाव को एक अकेले संकरे बिंदु से गुज़रने के लिए बाध्य करें।

प्रतिभागी हैं:

- **Action**: एक `type` और एक payload वाला एक सादा object, जैसे `{ type: "cart/item-added", sku: "TEE-RED-M", quantity: 1 }`। एक action कुछ ऐसा वर्णित करता है जो हुआ। इसमें कोई व्यवहार नहीं। actions बनाने वाले helper फ़ंक्शनों को action creators कहा जाता है।
- **Dispatcher**: अकेला hub। यह हर action प्राप्त करता है और इसे हर पंजीकृत store callback तक पहुँचाता है, synchronously, एक बार में एक action। यह एक dispatch प्रगति में होने के दौरान एक नया शुरू करने से इनकार करता है, जो cascades को रोकता है। यह `waitFor` भी देता है, ताकि एक store कह सके “मेरे से पहले cart store का अद्यतन लागू करें”।
- **Store**: एक domain (cart, inventory, shipping) के लिए state और तर्क रखता है। यह dispatcher के साथ एक callback पंजीकृत करता है, जिन actions की इसे परवाह है उनके जवाब में अपनी state अद्यतन करता है, और एक change event उत्सर्जित करता है। stores केवल getters उजागर करते हैं; कोई सार्वजनिक setters नहीं।
- **View**: store state से render करता है और change events को subscribe करता है। Flux शब्दों में, एक शीर्ष-स्तरीय “controller-view” stores से पढ़ता है और child घटकों को डेटा नीचे पास करता है। views उपयोगकर्ता इनपुट के जवाब में actions बनाते हैं लेकिन कभी सीधे stores को नहीं छूते।

उन्हें जोड़ने वाला नियम: डेटा action, dispatcher, store, view, और वापस action तक बहता है। कुछ भी पीछे नहीं बहता। एक store अपने handler के अंदर से dispatch नहीं कर सकता, और एक view एक store को नहीं बदल सकता। dispatcher एक संकीर्ण अनुबंध वाला एक [मीडिएटर](../मीडिएटर/) है, और हर action एक [कमांड](../कमांड/) object के क़रीब है, सिवाय इसके कि यह एक निर्देश के बजाय एक तथ्य वहन करता है।

## संरचना

```mermaid
flowchart LR
    V[View] -- user input --> AC[Action creator]
    API[Server response] --> AC
    AC -- action --> D[Dispatcher]
    D -- every action --> S1[CartStore]
    D -- every action --> S2[InventoryStore]
    D -- every action --> S3[ShippingStore]
    S3 -. waitFor .-> S1
    S1 -- change event --> V
    S2 -- change event --> V
    S3 -- change event --> V
```

view में एक click एक action creator बुलाता है, जो एक action बनाता है और इसे dispatch करता है। dispatcher उस action के साथ हर store का पंजीकृत callback बुलाता है। shipping store को नया subtotal चाहिए, इसलिए यह गणना से पहले cart store के token पर `waitFor` बुलाता है। हर बदला store एक change event उत्सर्जित करता है, और views stores को फिर से पढ़ते हैं और फिर से render करते हैं। server responses उसी तरह, actions के रूप में, प्रवेश करते हैं, इसलिए वे उपयोगकर्ता इनपुट जैसे ही पथ का पालन करते हैं।

## उदाहरण

नीचे का dispatcher मूल Facebook `Dispatcher` के आकार का पालन करता है: `register`, `dispatch`, `waitFor`, और नेस्टेड dispatches के विरुद्ध एक रक्षक।

```typescript
type DispatchToken = string;

export class Dispatcher<A> {
  private callbacks = new Map<DispatchToken, (action: A) => void>();
  private pending = new Set<DispatchToken>();
  private handled = new Set<DispatchToken>();
  private current: A | null = null;
  private dispatching = false;
  private nextId = 1;

  register(callback: (action: A) => void): DispatchToken {
    const token = `store_${this.nextId++}`;
    this.callbacks.set(token, callback);
    return token;
  }

  waitFor(tokens: DispatchToken[]): void {
    if (!this.dispatching) throw new Error("waitFor must be called while dispatching");
    for (const token of tokens) {
      if (this.pending.has(token)) {
        if (!this.handled.has(token)) throw new Error(`Circular waitFor on ${token}`);
        continue;
      }
      this.invoke(token);
    }
  }

  dispatch(action: A): void {
    if (this.dispatching) throw new Error("Cannot dispatch in the middle of a dispatch");
    this.dispatching = true;
    this.current = action;
    this.pending.clear();
    this.handled.clear();
    try {
      for (const token of this.callbacks.keys()) {
        if (!this.pending.has(token)) this.invoke(token);
      }
    } finally {
      this.dispatching = false;
      this.current = null;
    }
  }

  private invoke(token: DispatchToken): void {
    this.pending.add(token);
    this.callbacks.get(token)!(this.current as A);
    this.handled.add(token);
  }
}
```

actions एक discriminated union हैं, इसलिए हर store का `switch` compiler द्वारा जाँचा जाता है।

```typescript
export type ShopAction =
  | { type: "cart/item-added"; sku: string; unitPriceCents: number; quantity: number }
  | { type: "cart/item-removed"; sku: string }
  | { type: "inventory/loaded"; stock: Record<string, number> }
  | { type: "checkout/completed"; orderId: string };

export const dispatcher = new Dispatcher<ShopAction>();

export const cartActions = {
  addItem(sku: string, unitPriceCents: number, quantity = 1) {
    dispatcher.dispatch({ type: "cart/item-added", sku, unitPriceCents, quantity });
  },
  removeItem(sku: string) {
    dispatcher.dispatch({ type: "cart/item-removed", sku });
  },
};

export async function loadInventory(): Promise<void> {
  const response = await fetch("/api/inventory");
  const stock = (await response.json()) as Record<string, number>;
  dispatcher.dispatch({ type: "inventory/loaded", stock }); // server data enters as an action too
}
```

stores बदलाव सूचना के लिए एक छोटी base class साझा करते हैं। हर एक getters उजागर करता है और एक callback पंजीकृत करता है।

```typescript
abstract class Store {
  private listeners = new Set<() => void>();
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  protected emitChange(): void {
    for (const listener of this.listeners) listener();
  }
}

interface LineItem { sku: string; unitPriceCents: number; quantity: number }

class CartStore extends Store {
  private items: ReadonlyArray<LineItem> = [];
  readonly token = dispatcher.register((action) => {
    switch (action.type) {
      case "cart/item-added": {
        const existing = this.items.find((i) => i.sku === action.sku);
        this.items = existing
          ? this.items.map((i) => (i.sku === action.sku ? { ...i, quantity: i.quantity + action.quantity } : i))
          : [...this.items, { sku: action.sku, unitPriceCents: action.unitPriceCents, quantity: action.quantity }];
        this.emitChange();
        break;
      }
      case "cart/item-removed":
        this.items = this.items.filter((i) => i.sku !== action.sku);
        this.emitChange();
        break;
      case "checkout/completed":
        this.items = [];
        this.emitChange();
        break;
    }
  });

  getItems = (): ReadonlyArray<LineItem> => this.items;
  getSubtotalCents = (): number => this.items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
}

export const cartStore = new CartStore();

class ShippingStore extends Store {
  private feeCents = 599;
  readonly token = dispatcher.register((action) => {
    if (action.type.startsWith("cart/") || action.type === "checkout/completed") {
      dispatcher.waitFor([cartStore.token]); // read the subtotal only after the cart has updated
      const next = cartStore.getSubtotalCents() >= 7_500 ? 0 : 599;
      if (next !== this.feeCents) {
        this.feeCents = next;
        this.emitChange();
      }
    }
  });

  getFeeCents = (): number => this.feeCents;
}

export const shippingStore = new ShippingStore();
```

एक React view `useSyncExternalStore` के ज़रिए stores पढ़ता है, जो subscribe करता है और बदलाव पर फिर से render करता है। view केवल state पढ़ता है और action creators बुलाता है।

```tsx
import { useSyncExternalStore } from "react";

export function MiniCart() {
  const items = useSyncExternalStore(cartStore.subscribe, cartStore.getItems);
  const subtotal = useSyncExternalStore(cartStore.subscribe, cartStore.getSubtotalCents);
  const shipping = useSyncExternalStore(shippingStore.subscribe, shippingStore.getFeeCents);

  return (
    <aside aria-label="Cart">
      <ul>
        {items.map((item) => (
          <li key={item.sku}>
            {item.sku} x {item.quantity}
            <button onClick={() => cartActions.removeItem(item.sku)}>Remove</button>
          </li>
        ))}
      </ul>
      <p>Subtotal: ${(subtotal / 100).toFixed(2)}</p>
      <p>{shipping === 0 ? "Free shipping unlocked" : `Shipping: $${(shipping / 100).toFixed(2)}`}</p>
    </aside>
  );
}
```

ध्यान दें कि औपचारिकता के बदले आपको क्या मिलता है। हर बदलाव का एक नाम है जिसे आप log कर सकते हैं। shipping शुल्क की गणना कभी एक पुराने subtotal से नहीं हो सकती, क्योंकि `waitFor` subscription क्रम पर निर्भर रहने के बजाय stores को स्पष्ट रूप से क्रमबद्ध करता है। और अगर एक store अपने handler के अंदर से dispatch करने की कोशिश करता, तो dispatcher एक cascade शुरू होने देने के बजाय तुरंत throw करेगा।

## कब उपयोग करें

- कई views ओवरलैप होता डेटा दिखाते हैं जिसे सुसंगत रहना चाहिए, जैसे गिनतियाँ, योग, और status flags।
- state बदलाव कई स्रोतों (उपयोगकर्ता इनपुट, server pushes, polling) से आते हैं और आप चाहते हैं कि वे सभी एक पथ का पालन करें।
- आपको नामित events के एक log से “screen इस state में कैसे पहुँची?” का उत्तर देना है।
- एक domain में व्युत्पन्न state दूसरे पर निर्भर है, और आप चाहते हैं कि वह क्रम आकस्मिक के बजाय स्पष्ट हो।
- एक बड़ी टीम एक ही client पर काम करती है, और बदलावों के लिए एक समान, उबाऊ आकार स्थानीय चतुराई से अधिक मूल्यवान है।

## कब उपयोग न करें

- अधिकांश state एक घटक के लिए स्थानीय है, जैसे एक form field या एक खुला/बंद toggle। घटक state सरल और स्पष्ट है।
- app अधिकतर server डेटा है जिसे आप fetch, cache, और प्रदर्शित करते हैं। एक data-fetching cache library हाथ से लिखे stores से बेहतर उस काम में फिट है।
- आप आज React में नए सिरे से शुरू कर रहे हैं। एक एकल-store [रिड्यूसर](../रिड्यूसर/) डिज़ाइन (Redux या context के साथ `useReducer`) कम मशीनरी के साथ वही एक-तरफ़ा प्रवाह देता है, और Facebook की अपनी Flux library संग्रहीत है।
- अद्यतन सूक्ष्म और performance-संवेदनशील हैं, और [सिग्नल](../सिग्नल/) जैसा एक reactive मॉडल आपके लिए निर्भरताएँ ट्रैक करेगा।
- टीम छोटी है और screen गिनती कम है। action boilerplate debugging लाभ से भारी होगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर बदलाव एक नामित, log करने योग्य action है | Boilerplate: हर बदलाव के लिए action प्रकार, creators, और store handlers |
| प्रवाह की एक दिशा अद्यतन cascades और क्रम bugs हटाती है | परोक्षता सरल बदलावों को पालन करने में कई files ले जाती है |
| `waitFor` stores के बीच निर्भरताओं को स्पष्ट बनाता है | कई stores को अभी भी manual समन्वय चाहिए; `waitFor` शृंखलाएँ उलझ सकती हैं |
| views store state के सरल फ़ंक्शन बनते हैं | stores परिवर्तनशील singletons हैं, जो testing और server rendering को जटिल बनाते हैं |
| server responses और उपयोगकर्ता इनपुट एक ही पथ का पालन करते हैं | asynchronous workflows का कोई मानक घर नहीं; टीमें अपनी परिपाटियाँ गढ़ती हैं |

केंद्रीय तनाव ट्रेस करने योग्यता और प्रत्यक्षता के बीच है। Flux हर बदलाव को एक ही द्वार से गुज़ारता है ताकि आप इसे देख और क्रमबद्ध कर सकें, और क़ीमत यह है कि तुच्छ बदलाव भी लंबा रास्ता लेते हैं। पैटर्न तब लाभ देता है जब “मुझे नहीं पता यह संख्या क्यों ग़लत है” की लागत हर बदलाव के लिए एक action लिखने की लागत से अधिक हो। Redux ने कई stores को एक में मिलाकर और store परिवर्तन को एक [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) reducer से बदलकर इस व्यापार को कसा, जिसने `waitFor` की ज़रूरत हटाई और time-travel debugging को व्यावहारिक बनाया।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **actions को तथ्यों के रूप में रखें।** उन्हें भूतकाल में नाम दें (`item-added`, `checkout-completed`) ताकि वे वर्णित करें कि क्या हुआ। कई stores एक तथ्य पर प्रतिक्रिया कर सकते हैं; एक imperative “cart गिनती सेट करें” action view को एक store के आंतरिक से जोड़ता है।
- **async काम action creators में करें, stores में नहीं।** creator में fetch करें, फिर सफलता या विफलता actions dispatch करें। stores synchronous और परखने में आसान रहते हैं।
- **कभी एक store handler से dispatch न करें।** dispatcher का रक्षक एक कारण से है। अगर एक store को अनुवर्ती काम ट्रिगर करना है, तो इसे पहले dispatch के लौटने के बाद action creator में करें।
- **getters से अपरिवर्तनीय snapshots लौटाएँ।** `useSyncExternalStore` संदर्भ द्वारा तुलना करता है, इसलिए एक store जो अपनी array को उसी जगह बदलता है view को फिर से render नहीं करेगा।
- **dispatch करके stores परखें।** प्रति test एक नया dispatcher बनाएँ, store पंजीकृत करें, actions का एक क्रम dispatch करें, और getters पर assert करें।
- **dispatcher पर log करें।** `dispatch` में एक पंक्ति आपको एक पूर्ण action log देती है, जो उसका अधिकांश है जिसे Redux DevTools ने बाद में product बनाया।
- **कम stores पर विचार करें।** कई Flux codebases प्रति screen एक store या कुल एक store की ओर बहे, और इसी तरह Redux आया।

## ज्ञात उपयोग

- फ़ेसबुक ने अपनी web chat और notification सुविधाओं में Flux उपयोग किया, और इस उदाहरण में उपयोग किए `Dispatcher` के साथ `flux` package प्रकाशित किया; repository अब संग्रहीत है।
- रिडक्स स्वयं को Flux के एक विकास के रूप में वर्णित करता है और इसे prior art के रूप में सूचीबद्ध करता है।
- व्यूएक्स, Vue के लिए पहले की आधिकारिक state library, स्पष्ट रूप से Flux, Redux, और Elm Architecture से प्रेरित थी।
- एनजीआरएक्स Angular applications में एक Redux-शैली, Flux-वंशज store लाता है।

## संबंधित पैटर्न

- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): वह architecture जिसके विरुद्ध Flux को स्थापित किया गया; Flux two-way model-view कड़ियों को एक-तरफ़ा प्रवाह से बदलता है।
- [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/): एक अकेले model और एक शुद्ध update फ़ंक्शन के साथ एक-तरफ़ा प्रवाह पर Elm Architecture का दृष्टिकोण।
- [रिड्यूसर](../रिड्यूसर/): वह शुद्ध फ़ंक्शन जिसे Redux परिवर्तनशील Flux stores के स्थान पर उपयोग करता है।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): stores views को बदलाव की सूचना कैसे देते हैं।
- [मीडिएटर](../मीडिएटर/): dispatcher एक mediator है जिसके ज़रिए सभी stores बात करते हैं।
- [कमांड](../कमांड/): actions command objects से मिलते-जुलते हैं, लेकिन निर्देशों के बजाय events वर्णित करते हैं।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): server-पक्ष चचेरा भाई, जहाँ events का एक log सत्य का स्रोत है।
- [प्रोवाइडर](../प्रोवाइडर/): stores को props से पास किए बिना एक React tree को उपलब्ध कराने का सामान्य तरीक़ा।

## संदर्भ और आगे पढ़ने के लिए

- Facebook, “Flux: An Application Architecture for React”, React blog, मई 2014। <https://legacy.reactjs.org/blog/2014/05/06/flux.html>
- Facebook, Flux दस्तावेज़ीकरण, “In-Depth Overview”। <https://facebookarchive.github.io/flux/docs/in-depth-overview>
- Facebook, GitHub पर `flux` repository (संग्रहीत)। <https://github.com/facebookarchive/flux>
- Jing Chen और Tom Occhino, “Hacker Way: Rethinking Web App Development at Facebook”, F8 पर वार्ता, 2014। वह वार्ता जिसने Flux को सार्वजनिक रूप से प्रस्तुत किया।
- Redux दस्तावेज़ीकरण, “Prior Art”। <https://redux.js.org/understanding/history-and-design/prior-art>
- Redux दस्तावेज़ीकरण, “Three Principles”। <https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Evan Czaplicki और योगदानकर्ता, “The Elm Architecture”, An Introduction to Elm। <https://guide.elm-lang.org/architecture/>
- React दस्तावेज़ीकरण, “useSyncExternalStore”। <https://react.dev/reference/react/useSyncExternalStore>
- Martin Fowler, “GUI Architectures”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/uiArchs.html>
