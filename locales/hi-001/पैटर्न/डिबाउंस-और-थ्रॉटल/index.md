---
title: डिबाउंस और थ्रॉटल
slug: डिबाउंस-और-थ्रॉटल
category: user-interface
kind: pattern
summary: घटनाओं के उछालों को वश में करें, उछाल समाप्त होने के बाद एक handler को एक बार चलाकर (debounce) या इसके चलने तक प्रति अंतराल अधिकतम एक बार चलाकर (throttle)।
aliases:
  - डिबाउंस और थ्रॉटल
  - डिबाउंसिंग
  - थ्रॉटलिंग (क्लाइंट-पक्ष)
  - इवेंट हैंडलर की दर-सीमा
  - Debounce and Throttle
  - Debouncing
  - Throttling (client-side)
  - Rate-limiting event handlers
tags:
  - events
  - performance
  - input-handling
  - frontend
related:
  - थ्रॉटलिंग
  - रेट-लिमिटिंग
  - बैकप्रेशर
  - वर्चुअलाइज़्ड-लिस्ट
  - इवेंट-लूप
  - ऑब्ज़र्वर
  - ऑप्टिमिस्टिक-ui
---
# डिबाउंस और थ्रॉटल

## सारांश

user interfaces को घटनाएँ उछालों में मिलती हैं: हर 80 milliseconds पर एक keystroke, प्रति सेकंड दर्जनों scroll events, एक window को खींचे गए हर pixel के लिए एक resize event। debouncing तब तक प्रतीक्षा करता है जब तक उछाल एक निर्धारित समय के लिए रुक न जाए, फिर नवीनतम इनपुट के साथ handler को एक बार चलाता है। throttling उछाल जारी रहने तक handler को प्रति अंतराल अधिकतम एक बार चलाता है। दोनों घटनाओं की बाढ़ को काम की एक नियंत्रित धारा में बदलते हैं; वे इसमें भिन्न हैं कि उपयोगकर्ता उछाल के दौरान परिणाम देखता है या केवल इसके बाद।

## अन्य नाम

डिबाउंसिंग (Debouncing); थ्रॉटलिंग (क्लाइंट-पक्ष); इवेंट हैंडलर की दर-सीमा। “debounce” electronics से आता है, जहाँ एक यांत्रिक [switch](https://en.wikipedia.org/wiki/Switch#Contact_bounce) दबाए जाने पर कुछ milliseconds के लिए खुले और बंद के बीच उछलता है, और circuits या firmware उछालों को अनदेखा करते हैं ताकि एक दबाव एक बार गिना जाए।

## उद्देश्य

घटनाएँ कितनी बार आती हैं इसे महँगा काम कितनी बार चलता है इससे अलग करें, ताकि interface प्रतिक्रियाशील रहे और backends बाढ़ में न डूबें, जबकि फिर भी उपयोगकर्ता के वास्तविक इरादे पर प्रतिक्रिया करें: एक search box का अंतिम मान, वर्तमान scroll स्थिति, एक window का स्थिर आकार।

## समस्या

एक online store में live सुझावों के साथ एक product search box है। पहला कार्यान्वयन `input` event सुनता है और हर keystroke पर search API बुलाता है। सामान्य गति से “wireless headphones” टाइप करता एक ग्राहक दो सेकंड से कम में 19 अनुरोध भेजता है। उनमें से सत्रह उन prefixes के लिए हैं जो कोई नहीं चाहता था (“w”, “wi”, “wir”...)। सुझाव सूची हर परिणाम सेट से होकर झिलमिलाती है। इससे भी बुरा, responses क्रम से बाहर आते हैं: “wireless head” का उत्तर “wireless headphones” के उत्तर के बाद आता है और इसे अधिलेखित करता है, इसलिए ग्राहक उस पाठ के लिए पुराने सुझाव देखता है जो उसने टाइप करना समाप्त किया।

उसी site पर, product पृष्ठ एक “हाल में देखा” scroll स्थिति सहेजता है और scroll गहराई के आधार पर reviews आलस्य से लोड करता है। scroll handler हर scroll event पर layout पढ़ने वाला कोड चलाता है, जो एक phone पर प्रति सेकंड दर्जनों बार का मतलब है, और scrolling झटकेदार हो जाती है। इस बीच, order notes field हर keystroke पर स्वतः सहेजता है, और API टीम पूछ रही है कि एक ग्राहक ने दस मिनट में 600 PATCH अनुरोध क्यों उत्पन्न किए।

हर मामले का आकार समान है: घटनाएँ उस काम के मूल्य से बहुत तेज़ी से आती हैं जिसे वे ट्रिगर करती हैं।

## संदर्भ और प्रभावी कारक

- **घटनाएँ उत्पन्न करने में सस्ती और संभालने में महँगी हैं।** एक keystroke की कोई लागत नहीं; एक network अनुरोध, एक लंबी सूची का फिर से render, या एक layout पढ़ना बहुत महँगा हो सकता है।
- **उपयोगकर्ता इरादे की परवाह करता है, हर मध्यवर्ती state की नहीं।** अंतिम search शब्द हर prefix से अधिक मायने रखता है।
- **कुछ प्रतिक्रिया निरंतर रहनी चाहिए।** एक sticky header या एक प्रगति संकेतक जो केवल scrolling रुकने पर अद्यतन होता है टूटा महसूस होता है।
- **latency दृश्य है।** कार्य करने से पहले देरी का हर millisecond वह देरी है जिसे उपयोगकर्ता महसूस कर सकता है। लंबी debounce प्रतीक्षाएँ एक interface को सुस्त महसूस कराती हैं।
- **काम खोना नहीं चाहिए।** एक autosave जो उपयोगकर्ता के tab बंद करने पर अभी भी प्रतीक्षा कर रहा है डेटा खो देता है।
- **asynchronous परिणाम दौड़ सकते हैं।** आप कितनी बार कॉल करते हैं इसे घटाना अपने आप एक पुराने response को एक नए को अधिलेखित करने से नहीं रोकता।

## समाधान

handler को एक फ़ंक्शन में लपेटें जो हर आने वाली कॉल के लिए तय करता है कि handler को अभी, बाद में, या बिल्कुल नहीं चलाना है। दो नीतियाँ हैं।

**Debounce** handler को तब तक टालता है जब तक `wait` milliseconds तक कोई नई कॉल न आए। हर नई कॉल timer फिर से शुरू करती है। handler उछाल के अनुगामी किनारे पर, सबसे हाल के arguments के साथ, एक बार चलता है। एक अग्रणी-किनारा रूपांतर पहली कॉल पर तुरंत चलता है और फिर बाक़ी उछाल को अनदेखा करता है, जो उन बटनों के लिए उपयुक्त है जिन्हें दो बार submit नहीं होना चाहिए।

**Throttle** handler को प्रति `interval` milliseconds अधिकतम एक बार चलाता है। पहली कॉल तुरंत चलती है; अंतराल के दौरान की कॉलें नवीनतम arguments के साथ एक अनुगामी कॉल में समेटी जाती हैं, जो अंतराल समाप्त होने पर चलती है। एक निरंतर उछाल के दौरान handler इसलिए एक स्थिर दर पर चलता है।

चुनने के लिए अंगूठे के नियम: अगर केवल अंतिम मान मायने रखता है (search शब्द, form सत्यापन, window resize layout), तो debounce करें। अगर उपयोगकर्ता को उछाल के दौरान प्रगति देखनी है (scroll-जुड़े प्रभाव, drag previews, प्रगति रिपोर्टिंग, आवधिक autosave), तो throttle करें। scrolling या pointer गति से जुड़े दृश्य अद्यतनों के लिए, एक स्थिर अंतराल के बजाय [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) के साथ display की frame दर तक throttle करें।

प्रतिभागी हैं:

- **Event source**: इनपुट, scroll container, window, या socket जो घटनाएँ उत्पन्न करता है।
- **Wrapper**: debounced या throttled फ़ंक्शन, एक timer, नवीनतम arguments, और अंतिम run का समय रखता है।
- **Handler**: महँगा काम।
- **Control methods**: लंबित काम छोड़ने के लिए `cancel` (उदाहरण के लिए जब एक घटक unmount होता है) और लंबित काम तुरंत चलाने के लिए `flush` (उदाहरण के लिए पृष्ठ unload होने से पहले)।

इस पैटर्न को इसके server-पक्ष हमनामों से भ्रमित न करें। cloud architecture में [थ्रॉटलिंग](../थ्रॉटलिंग/) एक सर्विस है जो उन संसाधनों को सीमित करती है जिन्हें एक tenant या operation उपभोग कर सकता है, और [रेट लिमिटिंग](../रेट-लिमिटिंग/) एक quota से परे अनुरोधों को अस्वीकार करता है। वे एक साझा सर्विस को इसके clients से बचाते हैं। debounce और throttle client के अंदर चलते हैं और तय करते हैं कि client पहले स्थान पर कितनी बार काम उत्पन्न करता है; वे load घटाते हैं लेकिन कुछ लागू नहीं करते।

## संरचना

```mermaid
sequenceDiagram
    participant U as User events
    participant D as Debounced (wait 250 ms)
    participant T as Throttled (interval 250 ms)
    U->>D: event at 0 ms
    U->>T: event at 0 ms
    T-->>T: run now (leading)
    U->>D: event at 100 ms (timer restarts)
    U->>T: event at 100 ms (saved for trailing)
    U->>D: event at 200 ms (timer restarts)
    U->>T: event at 200 ms (replaces saved)
    T-->>T: run at 250 ms with 200 ms args
    D-->>D: quiet for 250 ms, run at 450 ms with 200 ms args
```

तीन घटनाएँ 100 milliseconds के अंतर पर आती हैं। throttled wrapper पहली घटना पर और फिर से अपना अंतराल समाप्त होने पर, नवीनतम arguments उपयोग करते हुए चलता है, इसलिए यह उछाल के दौरान नियमित output उत्पन्न करता है। debounced wrapper टालता रहता है; यह अंतिम घटना के 250 milliseconds बाद, अंतिम arguments के साथ, एक बार चलता है।

## उदाहरण

नीचे के दोनों wrappers handler के arguments पर सामान्य रूप से typed हैं, कॉलों को नवीनतम arguments में समेटते हैं, और `cancel` और `flush` उजागर करते हैं। tests के लिए घड़ी इंजेक्ट करने योग्य है।

```typescript
export interface Controlled<A extends unknown[]> {
  (...args: A): void;
  cancel(): void;
  flush(): void;
}

type Timer = ReturnType<typeof setTimeout>;

export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  waitMs: number,
  { leading = false, trailing = true }: { leading?: boolean; trailing?: boolean } = {},
): Controlled<A> {
  let timer: Timer | undefined;
  let pendingArgs: A | undefined;

  const invokePending = (): void => {
    const args = pendingArgs;
    pendingArgs = undefined;
    if (args) fn(...args);
  };

  const debounced = (...args: A): void => {
    const startingBurst = timer === undefined;
    if (timer !== undefined) clearTimeout(timer);
    if (leading && startingBurst) fn(...args);
    else pendingArgs = args;
    timer = setTimeout(() => {
      timer = undefined;
      if (trailing) invokePending();
      else pendingArgs = undefined;
    }, waitMs);
  };

  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pendingArgs = undefined;
  };

  const flush = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    invokePending();
  };

  return Object.assign(debounced, { cancel, flush });
}

export function throttle<A extends unknown[]>(
  fn: (...args: A) => void,
  intervalMs: number,
  now: () => number = () => performance.now(),
): Controlled<A> {
  let lastRun = Number.NEGATIVE_INFINITY;
  let timer: Timer | undefined;
  let pendingArgs: A | undefined;

  const run = (args: A): void => {
    lastRun = now();
    fn(...args);
  };

  const runPending = (): void => {
    timer = undefined;
    const args = pendingArgs;
    pendingArgs = undefined;
    if (args) run(args);
  };

  const throttled = (...args: A): void => {
    const remaining = intervalMs - (now() - lastRun);
    if (remaining <= 0 && timer === undefined) {
      run(args); // leading edge
      return;
    }
    pendingArgs = args; // keep only the latest call for the trailing edge
    timer ??= setTimeout(runPending, Math.max(remaining, 0));
  };

  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pendingArgs = undefined;
  };

  const flush = (): void => {
    if (timer === undefined) return;
    clearTimeout(timer);
    runPending();
  };

  return Object.assign(throttled, { cancel, flush });
}
```

search box अनुरोधों को debounce करता है और एक `AbortController` के साथ पिछला अनुरोध भी रद्द करता है, क्योंकि debouncing अनुरोधों की संख्या घटाता है लेकिन एक पुराने को अंत में समाप्त होने से नहीं रोक सकता।

```typescript
interface Suggestion {
  sku: string;
  name: string;
}

const searchInput = document.querySelector<HTMLInputElement>("#product-search");
const suggestionList = document.querySelector<HTMLUListElement>("#suggestions");
if (!searchInput || !suggestionList) throw new Error("search markup missing");

let inFlight: AbortController | undefined;

function showSuggestions(items: Suggestion[]): void {
  suggestionList!.replaceChildren(
    ...items.map((item) => {
      const li = document.createElement("li");
      li.textContent = item.name;
      li.dataset.sku = item.sku;
      return li;
    }),
  );
}

const fetchSuggestions = debounce(async (query: string) => {
  inFlight?.abort();
  if (query.length < 2) {
    showSuggestions([]);
    return;
  }
  const controller = new AbortController();
  inFlight = controller;
  try {
    const url = `/api/products/suggest?q=${encodeURIComponent(query)}`;
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    showSuggestions((await response.json()) as Suggestion[]);
  } catch (error) {
    if (!controller.signal.aborted) console.warn("suggestions failed", error);
  }
}, 250);

searchInput.addEventListener("input", () => fetchSuggestions(searchInput.value.trim()));
```

order notes field एक throttle के साथ स्वतः सहेजता है, इसलिए एक लंबा टाइपिंग session कभी नहीं (जैसा एक debounce उपयोगकर्ता के टाइप करते रहने पर करेगा) या हर keystroke पर के बजाय हर पाँच सेकंड पर सहेजता है। पृष्ठ छिपने पर लंबित काम flush होता है, ताकि अंतिम संपादन न खोए।

```typescript
const notes = document.querySelector<HTMLTextAreaElement>("#order-notes");
if (!notes) throw new Error("notes markup missing");
const orderId = notes.dataset.orderId ?? "";

const saveNotes = throttle((text: string) => {
  void fetch(`/api/orders/${orderId}/notes`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
    keepalive: true, // lets the request finish if the page is closing
  });
}, 5_000);

notes.addEventListener("input", () => saveNotes(notes.value));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saveNotes.flush();
});
```

## कब उपयोग करें

- search-as-you-type, autocomplete, और live सत्यापन जो एक server को बुलाते हैं: debounce।
- एक window या panel resize के बाद layout या charts की फिर से गणना: debounce।
- sticky headers, parallax, drag previews, और “और लोड करें” जाँचों जैसे scroll- या pointer-संचालित प्रभाव: throttle, आदर्श रूप से animation frames तक।
- निरंतर गतिविधि के दौरान आवधिक autosave, analytics heartbeats, या प्रगति रिपोर्टिंग: throttle।
- एक बटन या form के दोहरे submission को रोकना: अग्रणी-किनारा debounce (और भी बेहतर, अनुरोध चलने के दौरान control अक्षम करें)।
- फिर से render करने से पहले एक WebSocket या एक [ऑब्ज़र्वर](../ऑब्ज़र्वर/) subscription से संदेशों के उछालों को समेटना।

## कब उपयोग न करें

- जब हर घटना मायने रखती है, जैसे एक text editor के undo इतिहास में keystrokes, या वित्तीय order entry। घटनाएँ छोड़ना या मिलाना अर्थ बदलता है।
- जब handler सस्ता है। microseconds लेने वाले एक फ़ंक्शन को debounce करना केवल latency जोड़ता है।
- एक server की सुरक्षा के रूप में। clients संशोधित या bugged हो सकते हैं; server पर [रेट लिमिटिंग](../रेट-लिमिटिंग/) या [थ्रॉटलिंग](../थ्रॉटलिंग/) से सीमाएँ लागू करें।
- जब एक native तंत्र पहले से समस्या हल करता है: “क्या यह element दृश्य है” के लिए `IntersectionObserver`, element आकार के लिए `ResizeObserver`, scroll-जुड़ी styling के लिए CSS, scroll प्रदर्शन के लिए `passive` listeners।
- जब उत्पादक को धीमा होने के लिए कहा जा सकता है। आपके नियंत्रण वाले घटकों के बीच, [बैकप्रेशर](../बैकप्रेशर/) मध्यवर्ती घटनाएँ त्यागने से अधिक सटीक है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अनावश्यक काम, अनुरोध, और फिर से renders को नाटकीय रूप से काटता है | latency जोड़ता है: debounced परिणाम केवल उपयोगकर्ता के रुकने के बाद दिखते हैं |
| मुख्य thread को इनपुट और animation के लिए मुक्त रखता है | मध्यवर्ती states छोड़ी जाती हैं, जो उनके मायने रखने पर ग़लत है |
| छोटा, निर्भरता-मुक्त, एक handler के किनारे पर लागू करने में आसान | timers नकली घड़ियों के बिना कोड को परखना कठिन बनाते हैं |
| throttle निरंतर इनपुट के दौरान प्रतिक्रिया बहती रखता है | `flush` के बिना unmount या unload पर लंबित काम खो सकता है |
| दौड़ते अनुरोधों को वश में करने के लिए रद्दीकरण के साथ जुड़ता है | अपने आप क्रम से बाहर async परिणामों को नहीं रोकता |

केंद्रीय तनाव प्रतिक्रियाशीलता और दक्षता के बीच है। एक लंबी debounce प्रतीक्षा का मतलब कम अनुरोध और एक धीमा-महसूस होता interface है; एक छोटी तेज़ महसूस होती है और अधिक काम करती है। throttle अपने अंतराल के ज़रिए उसी तरह व्यापार करता है। पहले उपयोगकर्ता के दृष्टिकोण से संख्याएँ चुनें (टाइपिंग के लिए 150 से 300 milliseconds अधिकांश लोगों को स्वाभाविक लगता है) और फिर जाँचें कि परिणामी load स्वीकार्य है, बजाय एक ऐसे backend की सुरक्षा के लिए एक लंबी देरी चुनने के जिसे स्वयं की सुरक्षा करनी चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक wrapper instance रखें।** हर render पर एक नया debounced फ़ंक्शन बनाना (घटक frameworks में एक आम ग़लती) हर कॉल को अपना timer देता है, और कुछ भी debounced नहीं होता। इसे एक बार बनाएँ और एक स्थिर संदर्भ में रखें।
- **साफ़ करें।** जब एक घटक unmount हो या एक dialog बंद हो तो `cancel` बुलाएँ, ताकि पुराने handlers हटाए elements के विरुद्ध न चलें।
- **निकास पर flush करें।** saves के लिए, `visibilitychange` या `pagehide` पर flush करें और `keepalive` या `navigator.sendBeacon` उपयोग करें ताकि अनुरोध पृष्ठ से बचे।
- **दौड़ों को अलग से संभालें।** debounced fetches को `AbortController` के साथ जोड़ें, या responses को एक अनुरोध counter से tag करें और पुराने को अनदेखा करें।
- **ज़रूरत होने पर एक अधिकतम प्रतीक्षा जोड़ें।** बिना ऊपरी सीमा का एक debounce घटनाओं के आते रहने तक कभी नहीं चलता। Lodash का `debounce` इसके लिए एक `maxWait` विकल्प देता है; इसका `throttle` एक debounce के रूप में लागू है जिसका `maxWait` प्रतीक्षा के बराबर है।
- **frame-आधारित throttling।** दृश्य काम के लिए, एक समय में अधिकतम एक `requestAnimationFrame` callback निर्धारित करें और इसके अंदर नवीनतम state पढ़ें; [वर्चुअलाइज़्ड लिस्ट](../वर्चुअलाइज़्ड-लिस्ट/) में scroll प्रबंधन देखें।
- **नकली timers के साथ परखें।** अधिकांश test runners `setTimeout` बदल सकते हैं और समय आगे बढ़ा सकते हैं; `now` parameter throttle को भी नियतात्मक बनाता है।
- **event loop का सम्मान करें।** timer callbacks [इवेंट लूप](../इवेंट-लूप/) पर tasks के रूप में चलते हैं; एक व्यस्त मुख्य thread उन्हें देर करता है, इसलिए प्रतीक्षा को एक न्यूनतम मानें, एक सटीक समय नहीं।

## ज्ञात उपयोग

- लोडैश और अंडरस्कोर `debounce` और `throttle` प्रदान करते हैं, जावास्क्रिप्ट में वास्तविक संदर्भ कार्यान्वयन।
- आरएक्सजेएस streams के लिए `debounceTime`, `throttleTime`, और `auditTime` operators प्रदान करता है।
- ब्राउज़र पृष्ठभूमि tabs में timers को throttle करते हैं और आंतरिक रूप से इनपुट events को frame दर तक समेटते हैं।
- कीबोर्ड firmware और microcontroller कोड यांत्रिक switches को debounce करते हैं, जो इस शब्द का मूल है।

## संबंधित पैटर्न

- [थ्रॉटलिंग](../थ्रॉटलिंग/): tenants या operations द्वारा संसाधन उपयोग सीमित करने का server-पक्ष पैटर्न; समान शब्द, अलग जगह और उद्देश्य।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): server या gateway पर एक quota से परे अनुरोध अस्वीकार करता है; वह प्रवर्तन जो client-पक्ष throttling नहीं दे सकता।
- [बैकप्रेशर](../बैकप्रेशर/): उपभोक्ता के चुपचाप घटनाएँ छोड़ने के बजाय, एक उपभोक्ता को एक उत्पादक को धीमा होने का संकेत देने देता है।
- [वर्चुअलाइज़्ड लिस्ट](../वर्चुअलाइज़्ड-लिस्ट/): frame-throttled scroll प्रबंधन और अक्सर एक debounced filter पर निर्भर है।
- [इवेंट लूप](../इवेंट-लूप/): scheduling मॉडल जो उन timers को चलाता है जिन पर ये wrappers निर्भर हैं।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): event subscriptions वश में किए जा रहे उछालों का सामान्य स्रोत हैं।
- [ऑप्टिमिस्टिक UI](../ऑप्टिमिस्टिक-ui/): debounced saves के साथ जुड़ता है ताकि interface बदलाव तुरंत दिखाए जबकि server पकड़ता है।

## संदर्भ और आगे पढ़ने के लिए

- Lodash दस्तावेज़ीकरण, “_.debounce” और “_.throttle”। <https://lodash.com/docs/#debounce>
- David Corbacho, “Debouncing and Throttling Explained Through Examples”, CSS-Tricks, 2016। <https://css-tricks.com/debouncing-throttling-explained-examples/>
- MDN Web Docs, “Debounce” (शब्दावली)। <https://developer.mozilla.org/en-US/docs/Glossary/Debounce>
- MDN Web Docs, “Throttle” (शब्दावली)। <https://developer.mozilla.org/en-US/docs/Glossary/Throttle>
- MDN Web Docs, “Window: requestAnimationFrame() method”। <https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame>
- MDN Web Docs, “AbortController”। <https://developer.mozilla.org/en-US/docs/Web/API/AbortController>
- web.dev, “Optimize Interaction to Next Paint”। <https://web.dev/articles/optimize-inp>
- Wikipedia, “Switch”, खंड “Contact bounce”। <https://en.wikipedia.org/wiki/Switch#Contact_bounce>
