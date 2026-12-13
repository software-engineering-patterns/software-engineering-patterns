---
title: ऑप्टिमिस्टिक UI
slug: ऑप्टिमिस्टिक-ui
category: user-interface
kind: pattern
summary: एक उपयोगकर्ता action का अपेक्षित परिणाम तुरंत दिखाएँ, अनुरोध पृष्ठभूमि में भेजें, और server के उत्तर देने पर सामंजस्य करें या वापस पलटें।
aliases:
  - ऑप्टिमिस्टिक यूआई
  - आशावादी यूआई
  - ऑप्टिमिस्टिक अपडेट्स
  - आशावादी रेंडरिंग
  - Optimistic UI
  - Optimistic Updates
  - Optimistic Rendering
tags:
  - perceived-performance
  - state-management
  - client-server
  - user-experience
related:
  - स्केलेटन-स्क्रीन
  - ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
  - आइडेम्पोटेंसी-की
  - रीट्राई
  - कम्पेन्सेटिंग-ट्रांज़ैक्शन
  - प्रोग्रेसिव-एन्हांसमेंट
  - फ़्लक्स
  - कमांड
---
# ऑप्टिमिस्टिक UI

## सारांश

एक optimistic UI screen को ऐसे अद्यतन करता है जैसे एक उपयोगकर्ता की action पहले ही सफल हो चुकी हो, server के इसकी पुष्टि करने से पहले। अनुरोध पृष्ठभूमि में चलता है। जब server उत्तर देता है, client अपने अनुमान को आधिकारिक परिणाम से बदलता है, या, अगर अनुरोध विफल हुआ, तो बदलाव को वापस पलटता है और उपयोगकर्ता को बताता है। क्योंकि अधिकांश actions सफल होती हैं, अधिकांश उपयोगकर्ता बस एक interface देखते हैं जो तुरंत प्रतिक्रिया करता है।

## अन्य नाम

ऑप्टिमिस्टिक अपडेट्स (Optimistic updates), optimistic rendering। libraries उसी तंत्र के लिए ये नाम उपयोग करती हैं: Apollo Client का `optimisticResponse`, React का `useOptimistic` hook, और TanStack Query की optimistic update मार्गदर्शिकाएँ।

## उद्देश्य

आम, सफल होने की संभावना वाली actions की उपयोगकर्ता की अनुभूति से network latency हटाएँ, जबकि server को सत्य के स्रोत के रूप में रखें और दुर्लभ विफलता को ईमानदारी से संभालें।

## समस्या

एक किराना delivery app के बारे में सोचें। एक ख़रीदार items के बगल में “+” tap करके एक साप्ताहिक order बनाता है: दूध, अंडे, ब्रेड के दो loaves। हर tap cart सर्विस को एक अनुरोध भेजता है, और app response वापस आने तक पंक्ति पर एक spinner दिखाता है, फिर मात्रा और cart योग अद्यतन करता है।

एक घरेलू connection पर, round trip 150 milliseconds लेता है और कोई नोटिस नहीं करता। एक supermarket गलियारे में एक phone पर, यह 1.5 सेकंड लेता है। ख़रीदार जल्दी से दो बार “+” tap करता है, मात्रा को 1 पर रुका देखता है, फिर से tap करता है, और तीन loaves के साथ समाप्त होता है। spinners app को धीमा महसूस कराते हैं, ख़रीदार संख्याओं के अर्थ पर भरोसा खो देता है, और support को “भूतिया” items के बारे में शिकायतें मिलती हैं।

server समस्या नहीं। यह इन अनुरोधों का 99.9 प्रतिशत स्वीकार करता है। interface ख़रीदार को एक ऐसा परिणाम देखने के लिए प्रतीक्षा करा रहा है जो उनके tap करने के क्षण से लगभग निश्चित था।

## संदर्भ और प्रभावी कारक

- **latency दृश्य है।** 1968 में Robert Miller तक जाने वाला response-time शोध, बाद में Jakob Nielsen द्वारा सारांशित, सुझाता है कि लगभग 0.1 सेकंड तत्काल महसूस होता है और लगभग एक सेकंड से अधिक की देरी उपयोगकर्ता के विचार प्रवाह को बाधित करती है।
- **अधिकांश actions सफल होती हैं।** likes, cart में जोड़ना, एक setting toggle करना, एक सूची का क्रम बदलना, और एक chat संदेश भेजना शायद ही कभी विफल होते हैं जब इनपुट वैध हो।
- **server अधिकारी है।** यह सत्यापित करता है, व्यावसायिक नियम लागू करता है, IDs निर्धारित करता है, और परिणाम बदल सकता है (एक मूल्य को round करना, एक duplicate को मिलाना)।
- **विफलताएँ फिर भी होती हैं।** networks गिरते हैं, sessions समाप्त होते हैं, stock ख़त्म होता है, और एक दूसरे device ने वही डेटा बदला हो सकता है।
- **तेज़ लगातार actions ओवरलैप होती हैं।** पहले के लौटने से पहले एक दूसरा अनुरोध शुरू हो सकता है, और responses क्रम से बाहर आ सकते हैं।
- **कुछ actions अपरिवर्तनीय या महँगी हैं।** भुगतान, एक खाता हटाना, या एक कानूनी form जमा करना कभी पूरा होने से पहले पूरा नहीं दिखना चाहिए।

## समाधान

client पर दो प्रकार की state रखें: अंतिम state जिसकी server ने पुष्टि की, और लंबित actions की एक सूची जिनकी अभी पुष्टि नहीं हुई। उपयोगकर्ता जो देखता है वह हर लंबित action ऊपर लागू किए साथ पुष्ट state है। जब उपयोगकर्ता कार्य करता है, तो action को लंबित सूची में जोड़ें (screen तुरंत अद्यतन होती है) और अनुरोध भेजें। जब अनुरोध सफल होता है, server के response को पुष्ट state में मिलाएँ और action को लंबित सूची से हटाएँ। जब यह विफल होता है, action हटाएँ, जो स्वचालित रूप से screen से इसका प्रभाव हटाता है, और उपयोगकर्ता को बताएँ कि क्या हुआ।

यह “rebase” दृष्टिकोण दृश्य state को बदलने और बाद में इसे पलटने की कोशिश करने से अधिक मज़बूत है, क्योंकि समवर्ती actions को कभी उल्टे क्रम में खोलना नहीं पड़ता। Apollo Client की optimistic परतें और React का `useOptimistic` वैचारिक रूप से इसी तरह काम करते हैं।

प्रतिभागी हैं:

- **पुष्ट state।** सबसे हाल का server-आधिकारिक डेटा।
- **लंबित actions।** उपयोगकर्ता इरादों के वर्णन, हर एक client-उत्पन्न ID के साथ, पुष्टि की प्रतीक्षा में।
- **Reducer।** एक शुद्ध फ़ंक्शन जो state पर एक action लागू करता है; optimistic view और, अक्सर, server परिणाम का अनुमान लगाने दोनों के लिए उपयोग होता है।
- **Mutation भेजने वाला।** अनुरोध भेजता है, आदर्श रूप से एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) के साथ ताकि एक retry action को दो बार लागू न कर सके।
- **Reconciler।** response पर, पुष्ट state अद्यतन करता है और लंबित action हटाता है; विफलता पर, इसे हटाता है और त्रुटि रिपोर्ट करता है।
- **Feedback।** सूक्ष्म लंबित संकेतक और स्पष्ट विफलता संदेश, ताकि उपयोगकर्ता कभी लंबे समय तक गुमराह न हो।

## संरचना

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client store
    participant S as Cart service
    U->>C: tap "+" on bread
    C->>C: add pending action, view = confirmed + pending
    C-->>U: quantity shows 2 immediately
    C->>S: POST /cart/lines (idempotency key)
    alt success
        S-->>C: 200 with updated cart
        C->>C: confirmed = server cart, drop pending action
        C-->>U: view matches server (often unchanged)
    else failure
        S-->>C: 409 out of stock
        C->>C: drop pending action
        C-->>U: quantity back to 1, message shown
    end
```

उपयोगकर्ता बिना प्रतीक्षा के tap का परिणाम देखता है। network round trip फिर भी होता है, लेकिन अनुभूति के महत्वपूर्ण पथ से बाहर। आम मामले में, server का उत्तर अनुमान से मेल खाता है और कुछ भी दृश्य रूप से नहीं बदलता। दुर्लभ विफलता मामले में, view वापस पलटता है और समझाता है क्यों।

## उदाहरण

यह framework-तटस्थ TypeScript store एक shopping cart के लिए rebase दृष्टिकोण लागू करता है। कोई भी UI library इसे subscribe कर सकती है।

```typescript
// optimistic-cart.ts
export interface CartLine { sku: string; name: string; quantity: number; unitPriceCents: number }
export interface Cart { lines: CartLine[]; version: number }

export type CartAction =
  | { type: "set-quantity"; sku: string; quantity: number }
  | { type: "remove"; sku: string };

interface Pending { id: string; action: CartAction }

export function applyAction(cart: Cart, action: CartAction): Cart {
  switch (action.type) {
    case "set-quantity":
      return {
        ...cart,
        lines: cart.lines.map((l) => (l.sku === action.sku ? { ...l, quantity: action.quantity } : l)),
      };
    case "remove":
      return { ...cart, lines: cart.lines.filter((l) => l.sku !== action.sku) };
  }
}

type Listener = (view: { cart: Cart; pendingSkus: Set<string>; error?: string }) => void;

export class OptimisticCartStore {
  private pending: Pending[] = [];
  private listeners = new Set<Listener>();
  private lastError?: string;

  constructor(
    private confirmed: Cart,
    private readonly send: (action: CartAction, idempotencyKey: string) => Promise<Cart>,
  ) {}

  get view(): Cart {
    return this.pending.reduce((cart, p) => applyAction(cart, p.action), this.confirmed);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    this.emit();
    return () => this.listeners.delete(listener);
  }

  async dispatch(action: CartAction): Promise<void> {
    const entry: Pending = { id: crypto.randomUUID(), action };
    this.pending.push(entry);
    this.lastError = undefined;
    this.emit(); // the screen updates now

    try {
      const serverCart = await this.send(action, entry.id);
      // Ignore stale responses that arrive after a newer confirmed version.
      if (serverCart.version >= this.confirmed.version) this.confirmed = serverCart;
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : "Could not update your cart.";
    } finally {
      this.pending = this.pending.filter((p) => p.id !== entry.id);
      this.emit(); // either confirmed or rolled back
    }
  }

  private emit(): void {
    const pendingSkus = new Set(this.pending.map((p) => p.action.sku));
    for (const listener of this.listeners) listener({ cart: this.view, pendingSkus, error: this.lastError });
  }
}
```

उपयोग store को cart API और एक सरल renderer से जोड़ता है। idempotency key हर अनुरोध के साथ यात्रा करती है ताकि एक network retry ब्रेड को दो बार न जोड़ सके।

```typescript
// cart-page.ts
import { OptimisticCartStore, type Cart, type CartAction } from "./optimistic-cart.js";

class CartError extends Error {}

async function sendCartAction(action: CartAction, idempotencyKey: string): Promise<Cart> {
  const response = await fetch("/api/cart/actions", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
    body: JSON.stringify(action),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 409) {
    const body = (await response.json()) as { message: string };
    throw new CartError(body.message); // for example "Only 1 loaf of sourdough left"
  }
  if (!response.ok) throw new CartError("We could not update your cart. Please try again.");
  return (await response.json()) as Cart;
}

const initial = JSON.parse(document.getElementById("cart-state")!.textContent!) as Cart;
const store = new OptimisticCartStore(initial, sendCartAction);
const list = document.querySelector<HTMLUListElement>("#cart-lines")!;
const total = document.querySelector<HTMLElement>("#cart-total")!;
const alertBox = document.querySelector<HTMLElement>("#cart-alert")!;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

store.subscribe(({ cart, pendingSkus, error }) => {
  list.replaceChildren(
    ...cart.lines.map((line) => {
      const li = document.createElement("li");
      li.dataset.sku = line.sku;
      li.classList.toggle("is-pending", pendingSkus.has(line.sku)); // subtle visual hint
      li.innerHTML = `<span class="name"></span>
        <button type="button" data-delta="-1" aria-label="Remove one">-</button>
        <span class="qty"></span>
        <button type="button" data-delta="1" aria-label="Add one">+</button>`;
      li.querySelector(".name")!.textContent = line.name;
      li.querySelector(".qty")!.textContent = String(line.quantity);
      return li;
    }),
  );
  const cents = cart.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  total.textContent = money.format(cents / 100);
  alertBox.textContent = error ?? "";
});

list.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-delta]");
  const sku = button?.closest<HTMLLIElement>("li")?.dataset.sku;
  if (!button || !sku) return;
  const line = store.view.lines.find((l) => l.sku === sku);
  if (!line) return;
  const quantity = line.quantity + Number(button.dataset.delta);
  void store.dispatch(quantity <= 0 ? { type: "remove", sku } : { type: "set-quantity", sku, quantity });
});
```

जल्दी-जल्दी दो taps अब दो लंबित actions उत्पन्न करते हैं, और मात्रा तुरंत 1 से 2 से 3 पर जाती है। हर action एक निरपेक्ष मात्रा वहन करती है, एक delta नहीं, इसलिए भले ही server उन्हें क्रम से बाहर संसाधित करे अंतिम state versions की तुलना होने पर पूर्वानुमेय है। अगर दूसरी action विफल होती है क्योंकि stock ख़त्म हो गया, तो केवल वह action हटाई जाती है, view 2 दिखाता है, और alert समझाता है क्यों।

## कब उपयोग करें

- ऐसी actions जो भारी बहुमत मामलों में सफल होती हैं: likes, favorites, cart मात्रा बदलाव, toggles, नाम बदलना, क्रम बदलना, एक chat संदेश भेजना।
- action का परिणाम client पर पूर्वानुमेय है, केवल-server जानकारी के बिना।
- latency आपके उपयोगकर्ताओं के लिए ध्यान देने योग्य है, उदाहरण के लिए mobile networks पर या दूर के servers के साथ।
- एक rollback सस्ता और समझने योग्य है: उपयोगकर्ता देख सकता है कि क्या पलटा और फिर से कोशिश कर सकता है।
- server endpoint idempotent है या एक idempotency key स्वीकार करता है, इसलिए retries सुरक्षित हैं।

## कब उपयोग न करें

- भुगतान, orders, सीमित क्षमता वाली bookings, खाता हटाना, या कानूनी या वित्तीय परिणामों वाली कोई भी चीज़। वास्तविक प्रगति दिखाएँ और पुष्टि की प्रतीक्षा करें।
- ऐसी actions जो अक्सर विफल होती हैं (सख़्त सत्यापन, दुर्लभ stock के लिए भारी प्रतिस्पर्धा), जहाँ उपयोगकर्ता बार-बार उलटाव देखेंगे।
- server परिणाम को काफ़ी बदलता है (pricing, उत्पन्न सामग्री, search), इसलिए client इसका अच्छा अनुमान नहीं लगा सकता।
- दुष्प्रभाव तुरंत आपके UI के बाहर होते हैं, जैसे किसी दूसरे व्यक्ति को भेजा एक email; भेजे जाने से पहले “sent” दिखाना गुमराह करता है।
- जब एक [स्केलेटन स्क्रीन](../स्केलेटन-स्क्रीन/) या सरल प्रगति संकेतक ईमानदार और पर्याप्त तेज़ हो। आशावाद state प्रबंधन लागत जोड़ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| interface network latency की परवाह किए बिना तत्काल महसूस होता है | अधिक client state: लंबित actions, सामंजस्य, rollback |
| उपयोगकर्ता अपना प्रवाह रखते हैं और कम duplicate taps करते हैं | उपयोगकर्ता संक्षेप में एक ऐसी state देख सकते हैं जो कभी सत्य नहीं होती |
| batching और पृष्ठभूमि retry के साथ अच्छा काम करता है | concurrency bugs (क्रम से बाहर responses, ओवरलैप होती actions) सूक्ष्म हैं |
| server आधिकारिक रहता है; अनुमान हमेशा बदला जाता है | सुरक्षित रूप से retry करने के लिए idempotent endpoints चाहिए |
| offline queues के साथ स्वाभाविक रूप से जुड़ता है | विफलता संदेश सावधानी से डिज़ाइन करने होंगे वरना उपयोगकर्ता उलटाव चूक जाते हैं |

केंद्रीय तनाव प्रतिक्रियाशीलता और ईमानदारी के बीच है। interface जितनी तेज़ी से प्रतिक्रिया करता है, उतना ही यह ऐसी चीज़ों का दावा करता है जिन पर server अभी सहमत नहीं हुआ। optimistic UI उस जोखिम के लायक है जब सफलता की भारी संभावना हो और एक उलटाव उपयोगकर्ता के लिए समझने में सस्ता हो। जैसे-जैसे एक ग़लत अनुमान की लागत बढ़ती है, pessimistic पैटर्नों की ओर बढ़ें जो प्रगति दिखाते हैं और प्रतीक्षा करते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इरादे संग्रहीत करें, snapshots नहीं।** actions को एक लंबित सूची में रखें और view व्युत्पन्न करें, जैसे उदाहरण में। एक सहेजे snapshot को बहाल करके पलटना तब टूटता है जब दो actions ओवरलैप होती हैं।
- **जहाँ संभव हो निरपेक्ष मान उपयोग करें।** “मात्रा 3 पर सेट करें” “1 जोड़ें” से सुरक्षित है जब अनुरोध दोहराए या फिर से क्रमबद्ध हो सकते हैं। server पर [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) के साथ जोड़ें।
- **पुराने responses संभालें।** versions या timestamps की तुलना करें ताकि एक पुराना response नए पुष्ट डेटा को अधिलेखित न करे। यह [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/) का client-पक्ष चचेरा भाई है।
- **अस्थायी IDs map करें।** records बनाते समय, एक client ID उत्पन्न करें और पुष्टि पर इसे server ID से बदलें, किसी भी संदर्भ को अद्यतन करते हुए।
- **लंबित state सूक्ष्म रूप से दिखाएँ।** एक फीकी पंक्ति या छोटा icon चौकस उपयोगकर्ताओं को बताता है कि एक बदलाव उड़ान में है spinner वापस लाए बिना।
- **retries पर निर्णय लें।** कुछ actions को rollback से पहले [रीट्राई](../रीट्राई/) और backoff के साथ स्वचालित रूप से retry करना चाहिए; दूसरों को जल्दी विफल होना चाहिए और उपयोगकर्ता को तय करने देना चाहिए।
- **एक आधार-रेखा रखें।** form या link को इस तरह बनाएँ कि यह optimistic परत के बिना काम करे, फिर आशावाद को एक [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/) के रूप में जोड़ें।
- **विफलता पथ परखें।** tests में latency और त्रुटियाँ डालें, क्रम से बाहर responses सहित, और assert करें कि view server state पर अभिसरित होता है।

## ज्ञात उपयोग

- अपोलो Client mutations पर एक `optimisticResponse` विकल्प का समर्थन करता है जो एक अस्थायी परिणाम को अपने cache में लिखता है, फिर इसे वास्तविक response से बदलता है।
- रिएक्ट 19 `useOptimistic` hook प्रदान करता है, जो वर्तमान state और लंबित actions से एक optimistic state व्युत्पन्न करता है।
- टैनस्टैक Query `onError` में rollback के साथ `onMutate` के ज़रिए optimistic updates दस्तावेज़ित करता है।
- मैसेजिंग और सहयोग apps आमतौर पर एक भेजा संदेश तुरंत एक लंबित संकेतक के साथ दिखाते हैं, और delivery विफल होने पर इसे एक retry विकल्प के साथ विफल चिह्नित करते हैं।

## संबंधित पैटर्न

- [स्केलेटन स्क्रीन](../स्केलेटन-स्क्रीन/): प्रतीक्षा के दौरान अनुभूत गति सुधारता है; optimistic UI अपेक्षित परिणाम दिखाकर प्रतीक्षा से बचाता है।
- [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/): एक डेटा-परत तकनीक जो कोई टकराव नहीं मानती और commit पर जाँचती है; server पक्ष पर वही आशावाद।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): optimistic actions के पृष्ठभूमि retries को सुरक्षित बनाता है।
- [रीट्राई](../रीट्राई/): rollback का सहारा लेने से पहले क्षणिक विफलताओं से उबरता है।
- [कम्पेन्सेटिंग ट्रांज़ैक्शन](../कम्पेन्सेटिंग-ट्रांज़ैक्शन/): पूरी हुई के रूप में प्रस्तुत एक action को वापस पलटने का back-end समकक्ष।
- [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/): तत्काल interface के नीचे एक कार्यशील, गैर-optimistic आधार-रेखा रखता है।
- [फ़्लक्स](../फ़्लक्स/): इसका action-और-reducer मॉडल स्वाभाविक रूप से optimistic updates में फिट होता है।
- [कमांड](../कमांड/): लंबित actions commands हैं जिन्हें फिर से चलाया या त्यागा जा सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Apollo GraphQL दस्तावेज़ीकरण, “Optimistic mutation results”। <https://www.apollographql.com/docs/react/performance/optimistic-ui>
- React दस्तावेज़ीकरण, “useOptimistic”। <https://react.dev/reference/react/useOptimistic>
- TanStack Query दस्तावेज़ीकरण, “Optimistic Updates”। <https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates>
- Robert B. Miller, “Response time in man-computer conversational transactions”, *Proceedings of the AFIPS Fall Joint Computer Conference*, 1968।
- Jakob Nielsen, *Usability Engineering*, Academic Press, 1993। 0.1, 1, और 10 सेकंड response time सीमाओं पर चर्चा करती है।
- Luke Wroblewski, “Mobile Design Details: Avoid The Spinner”, LukeW Ideation + Design। <https://www.lukew.com/ff/entry.asp?1797>
- Wikipedia, “Optimistic replication”। <https://en.wikipedia.org/wiki/Optimistic_replication>
