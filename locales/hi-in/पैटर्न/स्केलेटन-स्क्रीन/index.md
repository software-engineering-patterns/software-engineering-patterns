---
title: स्केलेटन स्क्रीन
slug: स्केलेटन-स्क्रीन
category: user-interface
kind: pattern
summary: सामग्री लोड होने के दौरान, एक spinner के बजाय दिखने वाले पृष्ठ की एक धूसर, सामग्री-आकार की रूपरेखा दिखाएँ, फिर वास्तविक सामग्री को उसी layout में बदलें।
aliases:
  - स्केलेटन स्क्रीन
  - कंकाल स्क्रीन
  - स्केलेटन लोडर
  - सामग्री प्लेसहोल्डर
  - घोस्ट एलिमेंट्स
  - Skeleton Screen
  - Skeleton Loader
  - Content Placeholder
  - Ghost Elements
tags:
  - perceived-performance
  - loading-states
  - ux
  - frontend
related:
  - ऐप-शेल
  - ऑप्टिमिस्टिक-ui
  - लेज़ी-लोड
  - सर्वर-साइड-रेंडरिंग
  - प्रोग्रेसिव-एन्हांसमेंट
  - वर्चुअलाइज़्ड-लिस्ट
  - ग्रेसफ़ुल-डिग्रेडेशन
---
# स्केलेटन स्क्रीन

## सारांश

एक skeleton screen एक loading state है जो दिखने वाले पृष्ठ के एक ख़ाली संस्करण जैसी दिखती है: जहाँ पाठ जाएगा वहाँ धूसर पट्टियाँ, जहाँ images जाएँगी वहाँ boxes, सब अंतिम layout में। यह spinner को संरचना के एक preview से बदलती है, ताकि उपयोगकर्ता किसी विशिष्ट चीज़ की ओर प्रगति देखे और डेटा आने पर पृष्ठ न कूदे। यह बदलती है कि प्रतीक्षा कैसी महसूस होती है, और सावधानी से करने पर layout shift भी हटाती है; यह कुछ भी तेज़ लोड नहीं कराती।

## अन्य नाम

स्केलेटन लोडर (Skeleton loader), सामग्री placeholder (content placeholder), ghost elements, shimmer (उस animated highlight के नाम पर जिसे कई कार्यान्वयन placeholders पर फेरते हैं)।

## उद्देश्य

सामग्री की प्रतीक्षा को छोटा और अधिक पूर्वानुमेय महसूस कराएँ, परिणाम का आकार तुरंत दिखाकर, वास्तविक सामग्री के placeholders बदलने पर layout को स्थिर रखकर, और ध्यान इस पर केंद्रित करके कि क्या आ रहा है न कि इस तथ्य पर कि कुछ धीमा है।

## समस्या

एक order प्रबंधन dashboard की कल्पना करें। आप “Orders” click करते हैं और app एक API से अंतिम 50 orders fetch करता है जो आमतौर पर 300 milliseconds में उत्तर देता है और कभी-कभी तीन सेकंड लेता है। पहला संस्करण एक ख़ाली पृष्ठ पर एक केंद्रित spinner दिखाता है। फिर सूची एक साथ दिखती है, footer को नीचे धकेलती है, filter bar को खिसकाती है, और “Export” बटन को उस उपयोगकर्ता के cursor के नीचे से हटाती है जो इसे click करने की प्रतीक्षा कर रहा था।

यहाँ तीन चीज़ें ग़लत हैं। पहला, spinner केवल “प्रतीक्षा करें” कहता है; यह कोई संकेत नहीं देता कि क्या आ रहा है या चीज़ें कितनी आगे हैं, इसलिए हर सेकंड लंबा महसूस होता है। दूसरा, ख़ाली पृष्ठ से पूर्ण सूची तक का बदलाव अचानक है, और क्योंकि layout आरक्षित नहीं था, सामग्री उपयोगकर्ता की आँखों और हाथों के नीचे हिलती है। वह गति [Cumulative Layout Shift](https://web.dev/articles/optimize-cls) (CLS) के रूप में मापने योग्य है, Core Web Vitals में से एक। तीसरा, तेज़ responses पर spinner एक सेकंड के अंश के लिए चमकता है, जो एक loading state के बजाय एक गड़बड़ी के रूप में पढ़ता है।

Luke Wroblewski ने 2013 में Polar mobile app बनाते समय मूल अवलोकन का वर्णन किया। टीम के spinners जोड़ने के बाद, उपयोगकर्ताओं ने शिकायत की कि app में कितनी प्रतीक्षा शामिल थी। उनका निष्कर्ष था कि प्रगति संकेतक लोगों को घड़ी देखने पर मजबूर करते हैं: वे स्वयं प्रतीक्षा पर ध्यान खींचते हैं। पृष्ठ का एक ख़ाली संस्करण दिखाना और धीरे-धीरे इसमें जानकारी लोड करना ध्यान को सामग्री पर ले जाता है।

## संदर्भ और प्रभावी कारक

- **अनुभूत समय मापे समय से भिन्न है।** [Perceived performance](https://en.wikipedia.org/wiki/Perceived_performance) प्रतिक्रिया, पूर्वानुमेयता, और ध्यान कहाँ जाता है इस पर निर्भर है, केवल milliseconds पर नहीं।
- **उपयोगकर्ताओं को लगभग एक सेकंड के दसवें हिस्से के बाद प्रतिक्रिया चाहिए।** Jakob Nielsen की classic response-time सीमाएँ “तत्काल महसूस होता है” को लगभग 0.1 सेकंड और “विचार प्रवाह अबाधित” को लगभग 1 सेकंड पर रखती हैं। उससे आगे, उपयोगकर्ता को देखना होता है कि कुछ हो रहा है।
- **layout स्थिरता मायने रखती है।** दिखने के बाद हिलने वाली सामग्री ग़लत clicks और खोई पढ़ने की स्थिति का कारण बनती है।
- **चमक कुछ नहीं से बदतर है।** एक placeholder जो 50 milliseconds के लिए दिखता है और ग़ायब होता है दृश्य शोर है।
- **skeleton वास्तविकता से मेल खाना चाहिए।** एक तीन-column grid के आकार का skeleton जो एक अकेली सूची में बदलता है एक टूटा वादा है।
- **Accessibility।** screen reader उपयोगकर्ताओं को धूसर boxes से कुछ नहीं मिलता, और animated shimmer गति के प्रति संवेदनशील लोगों को परेशान कर सकता है।
- **अनुरक्षण।** हर skeleton एक घटक के layout का एक दूसरा संस्करण है जिसे वास्तविक वाले के बदलने पर बदलना चाहिए।

## समाधान

लक्ष्य view का एक placeholder संस्करण तुरंत render करें, वास्तविक सामग्री जैसे ही layout containers और अनुमानित आयामों का उपयोग करते हुए, लेकिन पाठ, images, और controls के स्थान पर तटस्थ blocks के साथ। जब डेटा आता है, placeholders को उसी जगह बदलें। क्योंकि boxes पहले से सही जगह घेरते हैं, उनके आसपास कुछ नहीं हिलता।

दो समय नियम परिणाम को परिष्कृत महसूस कराते हैं। skeleton को थोड़ा देर करें (लगभग 100 से 200 milliseconds), ताकि तेज़ responses बिना चमक के सीधे सामग्री पर जाएँ। एक बार skeleton दृश्य हो, इसे एक न्यूनतम अवधि (लगभग 300 से 500 milliseconds) तक रखें, ताकि यह दिखने के ठीक बाद न झपके।

प्रतिभागी हैं:

- **Skeleton view**: स्थिर-आकार placeholder blocks के साथ घटक का एक सरलीकृत render, सहायक तकनीक से छिपा चिह्नित।
- **Content view**: वास्तविक घटक, skeleton के साथ layout containers साझा करता है।
- **Loading controller**: अनुरोध ट्रैक करता है, तय करता है कि skeleton कब दिखाना है, न्यूनतम प्रदर्शन समय लागू करता है, और त्रुटियाँ और रद्दीकरण संभालता है।
- **Live region या busy state**: सहायक तकनीक को बताता है कि क्षेत्र लोड हो रहा है (उदाहरण के लिए [aria-busy](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy) के साथ) और कब यह तैयार है।

एक skeleton screen दो पड़ोसियों के बीच बैठती है। एक spinner या प्रगति bar बिना layout जानकारी के सामान्य प्रतिक्रिया है। [ऑप्टिमिस्टिक UI](../ऑप्टिमिस्टिक-ui/) server के पुष्टि करने से पहले उपयोगकर्ता की अपनी action का अनुमानित परिणाम दिखाता है। एक skeleton केवल उस डेटा के लिए संरचना दिखाता है जो client के पास अभी नहीं।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Pending: request starts
    Pending --> Content: data arrives before delay
    Pending --> Skeleton: delay elapses
    Skeleton --> Content: data arrives and minimum time met
    Skeleton --> Error: request fails
    Pending --> Error: request fails
    Content --> [*]
    Error --> Pending: retry
```

एक load Pending में शुरू होता है, जहाँ screen अभी भी वही दिखाती है जो पहले दिखाती थी। अगर डेटा देरी के भीतर आता है, view सीधे Content पर जाता है और skeleton कभी नहीं दिखता। वरना skeleton render होता है और कम से कम न्यूनतम अवधि तक रहता है, जिसके बाद सामग्री उसी layout slots में इसे बदलती है। विफलताएँ एक Error state पर जाती हैं जो skeleton को एक संदेश और एक retry action से बदलती है; एक विफलता के बाद हमेशा चमकता skeleton एक आम और भ्रमित करने वाला bug है।

## उदाहरण

नीचे का controller framework-मुक्त है। यह एक loader और एक render फ़ंक्शन लेता है, देरी और न्यूनतम-प्रदर्शन नियम लागू करता है, और एक `AbortSignal` के ज़रिए रद्दीकरण का समर्थन करता है ताकि दूर navigate करना पुराने परिणाम render न करे।

```typescript
export type LoadState<T> =
  | { kind: "pending" }
  | { kind: "skeleton" }
  | { kind: "ready"; data: T }
  | { kind: "error"; message: string };

export interface SkeletonTiming {
  showAfterMs: number;   // do not show a skeleton for fast responses
  minVisibleMs: number;  // once shown, keep it this long to avoid flicker
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function loadWithSkeleton<T>(
  load: (signal: AbortSignal) => Promise<T>,
  render: (state: LoadState<T>) => void,
  signal: AbortSignal,
  timing: SkeletonTiming = { showAfterMs: 150, minVisibleMs: 400 },
): Promise<void> {
  let shownAt = -1;
  render({ kind: "pending" });
  const timer = setTimeout(() => {
    shownAt = performance.now();
    render({ kind: "skeleton" });
  }, timing.showAfterMs);

  try {
    const data = await load(signal);
    clearTimeout(timer);
    if (shownAt >= 0) {
      const remaining = timing.minVisibleMs - (performance.now() - shownAt);
      if (remaining > 0) await wait(remaining);
    }
    if (!signal.aborted) render({ kind: "ready", data });
  } catch (error) {
    clearTimeout(timer);
    if (signal.aborted) return; // the user navigated away; render nothing
    render({ kind: "error", message: error instanceof Error ? error.message : "Unknown error" });
  }
}
```

यहाँ controller एक order सूची render कर रहा है। skeleton पंक्तियाँ वास्तविक पंक्तियों जैसे ही row container और स्थिर ऊँचाइयाँ उपयोग करती हैं, इसलिए बदलाव कोई layout shift नहीं करता। वास्तविक डेटा `textContent` के साथ लिखा जाता है, कभी HTML के रूप में नहीं।

```typescript
interface OrderSummary {
  id: string;
  customer: string;
  totalCents: number;
  placedAt: string; // ISO 8601
}

const found = document.querySelector<HTMLUListElement>("#orders");
if (!found) throw new Error("missing #orders");
const list: HTMLUListElement = found;

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

function skeletonRow(): HTMLLIElement {
  const row = document.createElement("li");
  row.className = "order-row order-row--skeleton";
  row.setAttribute("aria-hidden", "true");
  for (const width of ["wide", "medium", "narrow"]) {
    const bar = document.createElement("span");
    bar.className = `sk-bar sk-bar--${width}`;
    row.append(bar);
  }
  return row;
}

function orderRow(order: OrderSummary): HTMLLIElement {
  const row = document.createElement("li");
  row.className = "order-row";
  const cells = [
    `#${order.id} · ${order.customer}`,
    dates.format(new Date(order.placedAt)),
    money.format(order.totalCents / 100),
  ];
  for (const text of cells) {
    const cell = document.createElement("span");
    cell.textContent = text;
    row.append(cell);
  }
  return row;
}

function renderOrders(target: HTMLUListElement, state: LoadState<OrderSummary[]>): void {
  target.setAttribute("aria-busy", String(state.kind === "pending" || state.kind === "skeleton"));
  switch (state.kind) {
    case "pending":
      return; // keep the previous content during the short delay
    case "skeleton":
      target.replaceChildren(...Array.from({ length: 8 }, skeletonRow));
      return;
    case "ready":
      target.replaceChildren(...state.data.map(orderRow));
      return;
    case "error": {
      const row = document.createElement("li");
      row.className = "order-row order-row--error";
      row.textContent = `Could not load orders: ${state.message}`;
      target.replaceChildren(row);
      return;
    }
  }
}

let current: AbortController | undefined;

export function showOrders(status: "open" | "shipped"): Promise<void> {
  current?.abort();
  const controller = new AbortController();
  current = controller;
  return loadWithSkeleton<OrderSummary[]>(
    async (signal) => {
      const response = await fetch(`/api/orders?status=${status}&limit=50`, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as OrderSummary[];
    },
    (state) => renderOrders(list, state),
    controller.signal,
  );
}

void showOrders("open");
```

CSS (नहीं दिखाया) `.order-row` को एक स्थिर ऊँचाई देता है, हर `.sk-bar` को एक हल्की धूसर पृष्ठभूमि और गोल कोने देता है, और एक हल्का shimmer animation जोड़ता है जो [prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion) media query के तहत बंद होता है। आठ skeleton पंक्तियाँ सामान्य पहली screen का एक अनुमान है; एक viewport से अधिक कुछ नहीं जोड़ता।

## कब उपयोग करें

- एक view डेटा लोड होने के दौरान नोटिस करने योग्य समय तक (मोटे तौर पर 300 milliseconds से कुछ सेकंड) ख़ाली रहेगा।
- सामग्री का आकार पहले से ज्ञात है: सूचियाँ, cards, profiles, feeds, dashboards, लेख पृष्ठ।
- load पर layout shift एक वास्तविक समस्या है, मापी या रिपोर्ट की गई।
- आप एक [ऐप शेल](../ऐप-शेल/) को सामग्री से भर रहे हैं, और shell पहले से screen पर है।
- अलग क्षेत्र स्वतंत्र रूप से लोड होते हैं, और आप चाहते हैं कि हर एक दूसरों को रोके बिना स्वयं हल हो।

## कब उपयोग न करें

- responses लगभग हमेशा लगभग 150 milliseconds से तेज़ हैं। सामग्री सीधे दिखाएँ।
- प्रतीक्षा लंबी है (दसियों सेकंड) या काम मापने योग्य प्रगति वाला एक job है, जैसे एक upload या एक report export। एक अनुमान के साथ एक प्रगति bar उपयोग करें।
- परिणाम का layout अप्रत्याशित है: search परिणाम जो एक item या एक हज़ार हो सकते हैं, एक दस्तावेज़ जिसकी संरचना डेटा पर निर्भर है। एक ग़लत skeleton एक तटस्थ spinner से बदतर है।
- action एक उपयोगकर्ता-आरंभित write है, जैसे एक form सहेजना। बटन state दिखाएँ या [ऑप्टिमिस्टिक UI](../ऑप्टिमिस्टिक-ui/) उपयोग करें।
- पृष्ठ को [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/) के साथ server से इतनी तेज़ी से पूर्ण दिया जा सकता है कि कोई client-पक्ष loading state की ज़रूरत न हो।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रतीक्षा छोटी और अधिक पूर्वानुमेय महसूस होती है | वास्तविक load समय नहीं घटाता; एक धीमा backend छिपा सकता है |
| जगह आरक्षित करता है, इसलिए सामग्री बिना layout shift के आती है | layout ज्ञान दोहराता है; skeletons वास्तविक घटकों से भटकते हैं |
| उपयोगकर्ता सामग्री आने से पहले स्वयं को उन्मुख कर सकते हैं | एक बेमेल skeleton गुमराह करता है और फिर झटका देता है |
| क्षेत्रों को स्वतंत्र रूप से लोड और हल होने देता है | एक साथ कई चमकते क्षेत्र व्यस्त दिखते हैं और ध्यान भटका सकते हैं |
| streaming और incremental rendering के साथ अच्छा काम करता है | screen readers और कम गति के लिए अतिरिक्त काम चाहिए |

केंद्रीय तनाव आश्वासन और ईमानदारी के बीच है। एक skeleton वादा करता है “यह सामग्री आने वाली है, मोटे तौर पर ऐसी दिखती हुई”। जब वादा जल्दी निभाया जाता है, उपयोगकर्ता महसूस करते हैं कि app प्रतिक्रियाशील है। जब प्रतीक्षा खिंचती है, वही skeleton एक धीमे सिस्टम को छिपाने का एक विनम्र तरीक़ा बन जाता है, और उपयोगकर्ता सीखते हैं कि धूसर boxes का मतलब है “कुछ और करने जाओ”। skeletons को उन प्रतीक्षाओं के लिए रखें जिन्हें आपने पहले ही छोटा करने का काम किया है, और skeleton कैसा महसूस होता है इस पर भरोसा करने के बजाय वास्तविक load समय मापें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **skeletons को वास्तविक घटकों से व्युत्पन्न करें।** सबसे टिकाऊ दृष्टिकोण हर घटक का एक `loading` रूपांतर है जो placeholder children के साथ वही containers render करता है। अलग हाथ से बनाए skeleton घटक भटकते हैं।
- **आयाम स्थिर करें।** पंक्तियों, cards, और images के लिए ऊँचाइयाँ आरक्षित करें (एक image `aspect-ratio` आदर्श है)। layout-shift लाभ यहीं से आता है।
- **एक देरी और एक न्यूनतम प्रदर्शन समय उपयोग करें।** उदाहरण के 150 और 400 milliseconds उचित आरंभिक बिंदु हैं; उन्हें वास्तविक latency percentiles के विरुद्ध समायोजित करें।
- **भारी animate न करें।** एक धीमा, कम-contrast shimmer पर्याप्त है। इसे reduced-motion प्राथमिकताओं के तहत अक्षम करें। कुछ टीमें animation पूरी तरह छोड़ती हैं और फिर भी अधिकांश लाभ पाती हैं।
- **सहायक तकनीक को state की घोषणा करें।** placeholders को `aria-hidden` से छिपाएँ, loading के दौरान क्षेत्र पर `aria-busy` सेट करें, और सुनिश्चित करें कि लोड हुई सामग्री या एक त्रुटि घोषित या focusable हो।
- **हमेशा विफलता और रद्दीकरण संभालें।** skeleton को एक त्रुटि और एक retry action से बदलें, और उन अनुरोधों के परिणाम अनदेखा करें जिन्हें उपयोगकर्ता ने छोड़ दिया।
- **जब संभव हो stream करें।** server rendering और streaming के साथ, server एक क्षेत्र के fallback के रूप में skeleton भेज सकता है और वास्तविक सामग्री को इसमें stream कर सकता है, इसलिए किसी client-पक्ष अनुरोध की ज़रूरत नहीं। React का `Suspense` fallback इसका एक व्यापक रूप से उपयोग किया जाने वाला रूप है।
- **धीमा पथ परखें।** browser developer tools में network को throttle करें और development में कृत्रिम latency जोड़ें, वरना skeleton states अनदेखी सड़ जाएँगी।

## ज्ञात उपयोग

- ल्यूक व्रोब्लेव्स्की के Polar app ने skeleton-शैली progressive loading उपयोग की और उनके 2013 के लेख ने विचार का नामकरण और लोकप्रियकरण किया।
- बड़े सामाजिक और पेशेवर networks (उनमें Facebook और LinkedIn) posts लोड होने के दौरान feeds में धूसर, सामग्री-आकार के placeholders दिखाते हैं।
- यूट्यूब का web app thumbnails और शीर्षकों के आने से पहले placeholder video cards दिखाता है।
- घटक libraries skeleton घटक ship करती हैं, उदाहरण के लिए MUI का `Skeleton` और Ant Design का `Skeleton`।

## संबंधित पैटर्न

- [ऐप शेल](../ऐप-शेल/): एक app के स्थिर chrome को cache करता है; skeleton screens डेटा लोड होने के दौरान shell के अंदर सामग्री क्षेत्र भरती हैं।
- [ऑप्टिमिस्टिक UI](../ऑप्टिमिस्टिक-ui/): उपयोगकर्ता की अपनी action का अपेक्षित परिणाम तुरंत दिखाता है; एक skeleton केवल उस डेटा के लिए संरचना दिखाता है जो आपके पास नहीं।
- [लेज़ी लोड](../लेज़ी-लोड/): off-screen सामग्री fetch करना टालता है; skeletons उन टाले क्षेत्रों के लिए सामान्य placeholder हैं।
- [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/): एक skeleton की ज़रूरत हटा सकता है, या धीमे क्षेत्रों के लिए fallback के रूप में एक stream कर सकता है।
- [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/): script के बिना काम करने वाली सामग्री से शुरू करें, फिर loading states को एक संवर्धन के रूप में जोड़ें।
- [वर्चुअलाइज़्ड लिस्ट](../वर्चुअलाइज़्ड-लिस्ट/): लंबी सूचियाँ अक्सर उन items के लिए skeleton पंक्तियाँ दिखाती हैं जिनका डेटा अभी fetch नहीं हुआ।
- [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/): load विफल होने पर view क्या करता है बजाय हमेशा चमकते रहने के।

## संदर्भ और आगे पढ़ने के लिए

- Luke Wroblewski, “Mobile Design Details: Avoid The Spinner”, LukeW Ideation + Design, सितंबर 2013। वह post जिसने skeleton screens का नामकरण किया। <https://www.lukew.com/ff/entry.asp?1797>
- Samhita Tankala, “Skeleton Screens 101”, Nielsen Norman Group, 2023। <https://www.nngroup.com/articles/skeleton-screens/>
- Jakob Nielsen, “Response Times: The 3 Important Limits”, Nielsen Norman Group (मूल रूप से *Usability Engineering*, 1993 से)। <https://www.nngroup.com/articles/response-times-3-important-limits/>
- Jakob Nielsen, *Usability Engineering*, Academic Press, 1993।
- web.dev, “Optimize Cumulative Layout Shift”। <https://web.dev/articles/optimize-cls>
- MDN Web Docs, “aria-busy”। <https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy>
- MDN Web Docs, “prefers-reduced-motion”। <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion>
- React दस्तावेज़ीकरण, “Suspense”। <https://react.dev/reference/react/Suspense>
- Wikipedia, “Perceived performance”। <https://en.wikipedia.org/wiki/Perceived_performance>
