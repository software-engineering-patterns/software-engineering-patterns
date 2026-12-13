---
title: प्रोग्रेसिव एन्हांसमेंट
slug: प्रोग्रेसिव-एन्हांसमेंट
category: user-interface
kind: pattern
summary: सादे HTML और server round trips के साथ सबके लिए काम करने वाली एक आधार-रेखा बनाएँ, फिर उनका समर्थन करने वाले browsers के लिए संवर्धन के रूप में CSS और JavaScript ऊपर परतबद्ध करें।
aliases:
  - प्रोग्रेसिव एन्हांसमेंट
  - क्रमिक संवर्धन
  - पीई
  - परतबद्ध संवर्धन
  - Progressive Enhancement
  - PE
  - Layered Enhancement
tags:
  - resilience
  - accessibility
  - html
  - javascript
related:
  - ग्रेसफ़ुल-डिग्रेडेशन
  - सर्वर-साइड-रेंडरिंग
  - आइलैंड्स-आर्किटेक्चर
  - ऑप्टिमिस्टिक-ui
  - स्टैटिक-साइट-जनरेशन
  - फ़ॉलबैक
---
# प्रोग्रेसिव एन्हांसमेंट

## सारांश

progressive enhancement सामग्री और मुख्य कार्यक्षमता से शुरू होता है जो semantic HTML के रूप में दी जाती है जो किसी भी browser में काम करती है, हर action वास्तविक links और forms द्वारा संभाला जाता है। प्रस्तुति (CSS) और व्यवहार (JavaScript) परतों में जोड़े जाते हैं, हर एक को उपयोग से पहले समर्थन के लिए परखा जाता है। अगर एक परत अनुपस्थित है या विफल होती है, तो उपयोगकर्ता एक टूटे पृष्ठ के बजाय इसके नीचे की परत पर गिरता है।

## अन्य नाम

पीई (PE), परतबद्ध संवर्धन (layered enhancement)। इसकी अक्सर graceful degradation से तुलना की जाती है, जो सबसे समृद्ध अनुभव से शुरू होता है और कमज़ोर clients के लिए fallbacks जोड़ता है।

## उद्देश्य

हर पृष्ठ के मुख्य कार्य को हर उपयोगकर्ता के लिए, हर device और network पर काम कराएँ, और समृद्ध व्यवहार को उस आधार-रेखा के ऊपर एक सुधार के रूप में मानें न कि इसकी एक पूर्व शर्त के रूप में।

## समस्या

एक किराना शृंखला ग्राहकों को एक pickup time slot आरक्षित करने देती है। पृष्ठ एक client-rendered widget के रूप में बना था: एक `<div>` जिसे एक script clickable tiles से भरती है, हर एक एक `fetch` कॉल से जुड़ा। यह developers के laptops पर अच्छा काम करता है।

production में, कुछ प्रतिशत sessions कभी booking पूरी नहीं करते। logs कई कारण प्रकट करते हैं। कुछ ग्राहक trains में हैं जहाँ 300 KB bundle आधे रास्ते में time out होता है। एक corporate proxy एक अपरिचित domain से scripts हटा देता है। एक browser extension startup के दौरान एक त्रुटि throw करता है, जो widget को render होने से रोकती है। एक screen reader उपयोगकर्ता एक tile नहीं चुन सकता, क्योंकि tiles roles या keyboard समर्थन के बिना `<div>` elements हैं। एक पुराने tablet में एक API नहीं है जिसे bundle ने मान लिया था। इन सभी ग्राहकों के लिए, परिणाम समान है: एक ख़ाली box और book करने का कोई तरीक़ा नहीं।

इनमें से किसी के पास सक्षम device या इच्छुक उपयोगकर्ता की कमी नहीं थी। उनके पास उस एक चीज़ की कमी थी जिस पर डिज़ाइन निर्भर था: एक पूरी तरह पहुँचाई, पूरी तरह execute होती script। यही कारण है कि GOV.UK service manual टीमों को बताता है कि सभी सरकारी सर्विसों को progressive enhancement का पालन करना चाहिए, भले ही एक सर्विस के हिस्से को JavaScript चाहिए।

## संदर्भ और प्रभावी कारक

- **delivery अविश्वसनीय है।** networks गिरते हैं, CDNs विफल होते हैं, proxies हस्तक्षेप करते हैं, और extensions पृष्ठ तोड़ते हैं। scripts सबसे नाज़ुक परत हैं क्योंकि एक अकेली त्रुटि उन सबको रोक सकती है।
- **devices बहुत भिन्न हैं।** पुराने browsers, कम-श्रेणी phones, e-readers, और सहायक तकनीक सभी आपकी site पर आते हैं।
- **HTML उल्लेखनीय रूप से मज़बूत है।** browsers जो नहीं समझते उसे अनदेखा करते हैं और फिर भी बाक़ी render करते हैं। forms और links शुरुआती web से काम करते रहे हैं।
- **उपयोगकर्ता समृद्ध अंतःक्रिया की अपेक्षा करते हैं।** तत्काल सत्यापन, कोई पूर्ण-पृष्ठ reloads नहीं, और सहज संक्रमण अब सामान्य हैं।
- **टीमें JavaScript-प्रथम उपकरणों से बनाती हैं।** कई frameworks HTML से शुरू करने की तुलना में client पर सब कुछ render करना आसान बनाते हैं।
- **accessibility एक आवश्यकता है।** semantic elements मुफ़्त में keyboard समर्थन और screen reader semantics लाते हैं; custom widgets को उन्हें हाथ से फिर से बनाना पड़ता है।

## समाधान

तीन परतों में, इस क्रम में बनाएँ, और हर एक को इसके ऊपर की परतों से स्वतंत्र रखें।

1. **HTML में सामग्री और कार्य।** semantic elements उपयोग करें। हर action एक link (`<a href>`) या एक form (`<form action method>`) है जिसे server एक पूर्ण पृष्ठ response के साथ संभाल सकता है।
2. **CSS में प्रस्तुति।** layout और styling HTML को संवर्धित करते हैं। नई तकनीकों के लिए feature queries (`@supports`) उपयोग करें, ताकि पुराने browsers को फिर भी एक पठनीय पृष्ठ मिले।
3. **JavaScript में व्यवहार।** scripts उन्हीं links और forms को रोकती हैं जिन्हें आधार-रेखा उपयोग करती है, जाँचती हैं कि उनकी ज़रूरत की सुविधाएँ मौजूद हैं, और फिर एक समृद्ध पथ देती हैं: in-place अद्यतन, live सत्यापन, animations। अगर एक जाँच विफल होती है या एक script throw करती है, तो आधार-रेखा फिर भी काम करती है।

प्रतिभागी हैं:

- **आधार-रेखा markup।** semantic HTML जो सारी सामग्री और हर action वहन करता है।
- **Server endpoints।** सादे form posts और navigations संभालते हैं, और संवर्धित अनुरोधों का भी उत्तर दे सकते हैं (उदाहरण के लिए JSON या HTML टुकड़े)।
- **Feature detection।** कोड जो browser नाम सूँघने के बजाय उन क्षमताओं को परखता है जिनकी एक संवर्धन को ज़रूरत है।
- **संवर्धन scripts।** [Unobtrusive JavaScript](https://en.wikipedia.org/wiki/Unobtrusive_JavaScript) जो मौजूदा elements से जुड़ती है और कभी एक कार्य पूरा करने का एकमात्र तरीक़ा नहीं बनती।

progressive enhancement एक डिज़ाइन दृष्टिकोण है, एक rendering तकनीक नहीं। [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/), [स्टैटिक साइट जनरेशन](../स्टैटिक-साइट-जनरेशन/), और [आइलैंड्स आर्किटेक्चर](../आइलैंड्स-आर्किटेक्चर/) इसे आसान बनाते हैं, क्योंकि वे सभी पहले HTML देते हैं। एक client-rendered application अभी भी इसे अपनी सीमाओं के भीतर लागू कर सकता है, लेकिन यह एक नुक़सान पर शुरू होता है।

## संरचना

```mermaid
flowchart TB
    subgraph Layer3[Layer 3: JavaScript behavior]
        JS[Intercept submit, fetch JSON, update in place]
    end
    subgraph Layer2[Layer 2: CSS presentation]
        CSS[Layout, styling, @supports for newer features]
    end
    subgraph Layer1[Layer 1: HTML content and function]
        Form[form method=post action=/pickup-slots] --> Server[Server handles POST, redirects]
    end
    Layer3 -->|enhances| Layer1
    Layer2 -->|styles| Layer1
    JS -. on failure, falls back to .-> Form
```

HTML form नींव है और स्वयं server से बात करता है। CSS इसे style करता है। JavaScript, जब यह लोड होती है और ज़रूरी सुविधाएँ मौजूद होती हैं, submit event रोकती है और `fetch` के ज़रिए वही action करती है, पृष्ठ को in-place अद्यतन करते हुए। अगर script लोड होने में विफल होती है, throw करती है, या एक अनुपस्थित सुविधा का पता लगाती है, तो यह form को अकेला छोड़ देती है और browser सामान्य रूप से submit करता है।

## उदाहरण

आधार-रेखा radio बटनों के साथ एक server-rendered form है, प्रति slot एक। यह बिल्कुल बिना JavaScript के काम करता है। server handler एक सामान्य form post और एक संवर्धित अनुरोध दोनों स्वीकार करता है, उन्हें अलग बताने के लिए `Accept` header उपयोग करते हुए।

```typescript
// server/pickup-slots.ts (a framework-neutral handler using web-standard Request and Response)
interface Slot { id: string; label: string; remaining: number }

declare function listSlots(storeId: string): Promise<Slot[]>;
declare function reserveSlot(customerId: string, slotId: string): Promise<{ ok: true } | { ok: false; reason: string }>;
declare function escapeHtml(text: string): string;

export async function renderSlotForm(storeId: string, error?: string): Promise<string> {
  const slots = await listSlots(storeId);
  const options = slots
    .map((s) => `<label><input type="radio" name="slotId" value="${escapeHtml(s.id)}" required
      ${s.remaining === 0 ? "disabled" : ""}> ${escapeHtml(s.label)} (${s.remaining} left)</label>`)
    .join("");
  return `<form method="post" action="/pickup-slots" class="slot-picker">
    <fieldset><legend>Choose a pickup time</legend>${options}</fieldset>
    ${error ? `<p role="alert">${escapeHtml(error)}</p>` : ""}
    <p class="status" aria-live="polite"></p>
    <button type="submit">Reserve slot</button>
  </form>`;
}

export async function handleReserve(request: Request, customerId: string): Promise<Response> {
  const form = await request.formData();
  const slotId = String(form.get("slotId") ?? "");
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;
  const result = await reserveSlot(customerId, slotId);

  if (wantsJson) {
    return Response.json(result, { status: result.ok ? 200 : 409 });
  }
  if (result.ok) {
    return Response.redirect(new URL("/pickup-slots/confirmed", request.url), 303); // Post/Redirect/Get
  }
  const html = await renderSlotForm("store-42", result.reason);
  return new Response(html, { status: 409, headers: { "content-type": "text/html; charset=utf-8" } });
}
```

संवर्धन script form खोजती है, उन सुविधाओं की जाँच करती है जिन पर यह निर्भर है, और submission संभालती है। यह उसी `FormData` को उसी URL पर post करती है, इसलिए अनुरक्षित करने के लिए एक server कोड पथ है। कोई भी अप्रत्याशित विफलता एक सामान्य submit पर गिरती है।

```typescript
// client/enhance-slot-picker.ts
type ReserveResult = { ok: true } | { ok: false; reason: string };

function supportsEnhancement(): boolean {
  return "fetch" in window && "FormData" in window && "AbortSignal" in window && "timeout" in AbortSignal;
}

function enhanceSlotPicker(form: HTMLFormElement): void {
  const status = form.querySelector<HTMLElement>(".status");
  const button = form.querySelector<HTMLButtonElement>("button[type=submit]");
  if (!status || !button) return; // markup changed; keep the baseline

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = "Reserving...";

    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(8_000),
      });
      const result = (await response.json()) as ReserveResult;
      if (result.ok) {
        window.location.assign("/pickup-slots/confirmed");
        return;
      }
      status.textContent = result.reason;
      button.disabled = false;
    } catch {
      // Network trouble or an unexpected response: let the browser do a normal post.
      form.submit();
    }
  });

  form.classList.add("is-enhanced"); // CSS can now style for the richer experience
}

if (supportsEnhancement()) {
  document.querySelectorAll<HTMLFormElement>("form.slot-picker").forEach(enhanceSlotPicker);
}
```

ध्यान दें कि script क्या नहीं करती। यह slots render नहीं करती, अपना markup नहीं गढ़ती, या एक ऐसा endpoint नहीं बुलाती जिस तक आधार-रेखा नहीं पहुँच सकती। यह मानती है कि HTML पहले से काम कर रहा है और इसे बेहतर बनाती है। `is-enhanced` class CSS को उन सुविधाओं को छिपाने देती है जो केवल scripting के साथ अर्थ रखती हैं, ताकि एक गैर-संवर्धित आगंतुक कभी एक ऐसा control न देखे जो कुछ नहीं करता।

## कब उपयोग करें

- सार्वजनिक सर्विसें जहाँ आप browser, device, या network नियंत्रित नहीं कर सकते: सरकार, स्वास्थ्य, banking, retail, समाचार।
- sign up करना, खोजना, ख़रीदना, book करना, और भुगतान करना जैसे मुख्य कार्य, जिन्हें ख़राब परिस्थितियों में काम करना चाहिए।
- कानूनी या नैतिक accessibility दायित्वों वाली sites।
- सामग्री sites जो पहले से server पर या build समय पर HTML render करती हैं, जहाँ आधार-रेखा लगभग मुफ़्त है।
- टीमें जो अपनी script त्रुटियों और third-party विफलताओं के विरुद्ध लचीलापन चाहती हैं।

## कब उपयोग न करें

- ऐसे applications जिनका मुख्य कार्य स्वाभाविक रूप से client-पक्ष है, जैसे image editors, games, maps, real-time सहयोगी canvases, या video कॉलें। वहाँ एक सार्थक HTML आधार-रेखा मौजूद नहीं; इसके बजाय एक स्पष्ट संदेश दें।
- एक ज्ञात, प्रबंधित browser बेड़े पर उपयोग किए आंतरिक उपकरण, जहाँ अतिरिक्त आधार-रेखा काम कम ख़रीदता है।
- offline-प्रथम applications जिनका मुख्य मूल्य client-पक्ष storage और sync से आता है।
- prototypes और फेंकने योग्य demos जहाँ बनाने की गति पहुँच से अधिक मायने रखती है। launch से पहले फिर से देखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| मुख्य कार्य script विफलताओं, धीमे networks, और पुराने devices के बावजूद काम करते हैं | डिज़ाइन और परखने के लिए दो पथ (आधार-रेखा और संवर्धित) |
| accessibility सुधरती है क्योंकि semantic HTML अर्थ और keyboard समर्थन वहन करता है | केवल JSON APIs नहीं, हर action के लिए server-पक्ष प्रबंधन चाहिए |
| सामग्री render करने में तेज़ और search engines के लिए index करने में आसान है | कुछ समृद्ध अंतःक्रियाओं को पहले links और forms के रूप में व्यक्त करना अटपटा है |
| संवर्धन स्वतंत्र रूप से ship, हटाए, या विफल हो सकते हैं | client-rendered frameworks के defaults से लड़ता है |
| सामग्री, प्रस्तुति, और व्यवहार के एक साफ़ अलगाव को प्रोत्साहित करता है | designers को केवल आदर्श नहीं, आधार-रेखा अनुभव की योजना बनानी होती है |

केंद्रीय तनाव पहुँच और समृद्धि के बीच है। पहले आधार-रेखा डिज़ाइन करने में शुरू में प्रयास लगता है और यह सीमित करता है कि कुछ अंतःक्रियाएँ कैसे बनाई जाती हैं। बदले में, हर संवर्धन वैकल्पिक बन जाता है, जिसका मतलब है कि संवर्धन परत में हर विफलता झेलने योग्य है। आधार-रेखा छोड़ने वाली टीमें आमतौर पर अपने पहले CDN outage या अपने पहले accessibility audit के दौरान पता लगाती हैं कि इसका क्या मूल्य था।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **शाब्दिक रूप से HTML से शुरू करें।** संवर्धन कोड लिखने से पहले JavaScript अक्षम के साथ पृष्ठ बनाएँ और परखें।
- **एक server पथ उपयोग करें।** संवर्धित अनुरोधों को एक अलग `Accept` header के साथ उन्हीं endpoints पर पहुँचने दें, या HTML टुकड़े लौटाएँ, ताकि व्यावसायिक नियम एक जगह रहें।
- **सुविधाओं का पता लगाएँ, browsers का नहीं।** उन विशिष्ट APIs को परखें जिनकी आपको ज़रूरत है। आधुनिक scripts को `<script type="module">` के साथ लोड करें, जिसे पुराने browsers अनदेखा करते हैं।
- **आधार-रेखा की ओर विफल हों।** संवर्धनों को लपेटें ताकि एक exception मूल व्यवहार को बरक़रार छोड़े, जैसा उदाहरण में `catch` करता है।
- **semantics रखें।** अगर आप एक native control को एक custom से बदलते हैं, तो roles, labels, focus प्रबंधन, और keyboard समर्थन रखें।
- **इसे graceful degradation से अलग करें।** इस catalog में [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/) तनाव के तहत सुविधाएँ छोड़ते एक चलते सिस्टम का वर्णन करता है; front-end चर्चाओं में यह शब्द उस ऊपर-से-नीचे डिज़ाइन दृष्टिकोण का भी नाम है जिसे progressive enhancement उलटता है।
- **आशावाद के साथ सावधानी से जोड़ें।** [ऑप्टिमिस्टिक UI](../ऑप्टिमिस्टिक-ui/) एक अच्छा संवर्धन है जब तक अंतर्निहित form इसके बिना भी काम करता है।

## ज्ञात उपयोग

- जीओवी.यूके service manual सर्विसों से progressive enhancement उपयोग करने की माँग करता है और दस्तावेज़ित करता है कि उस तरह कैसे बनाएँ।
- रीमिक्स और SvelteKit form actions इस तरह डिज़ाइन किए गए हैं कि forms JavaScript के बिना submit हों और इसके लोड होने पर संवर्धित हों।
- हॉटवायर (Turbo) और htmx पृष्ठों को in-place अद्यतन करने के लिए मानक links और forms रोकते हैं, सामान्य navigation पर गिरते हुए।
- स्टैटिक generators या [आइलैंड्स आर्किटेक्चर](../आइलैंड्स-आर्किटेक्चर/) के साथ बनी कई सामग्री sites पहले कार्यशील HTML ship करती हैं और केवल विशिष्ट widgets में scripts जोड़ती हैं।

## संबंधित पैटर्न

- [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/): run time पर विफलता के तहत कार्यक्षमता घटाता है; progressive enhancement पहले घटा संस्करण डिज़ाइन करता है।
- [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/): प्रति अनुरोध HTML आधार-रेखा देता है।
- [स्टैटिक साइट जनरेशन](../स्टैटिक-साइट-जनरेशन/): पहले से बनी files से HTML आधार-रेखा देता है।
- [आइलैंड्स आर्किटेक्चर](../आइलैंड्स-आर्किटेक्चर/): स्वतंत्र hydration के साथ व्यक्तिगत घटकों पर संवर्धन लागू करता है।
- [ऑप्टिमिस्टिक UI](../ऑप्टिमिस्टिक-ui/): एक संवर्धन जो actions को तत्काल महसूस कराता है, एक कार्यशील form पर परतबद्ध।
- [फ़ॉलबैक](../फ़ॉलबैक/): पसंदीदा पथ विफल होने पर एक कमतर विकल्प का सामान्य लचीलापन विचार।

## संदर्भ और आगे पढ़ने के लिए

- Steven Champeon और Nick Finck, “Inclusive Web Design for the Future”, SXSW Interactive में प्रस्तुति, 2003। वह वार्ता जिसने यह शब्द प्रस्तुत किया।
- Aaron Gustafson, “Understanding Progressive Enhancement”, *A List Apart*, 2008। <https://alistapart.com/article/understandingprogressiveenhancement/>
- Aaron Gustafson, *Adaptive Web Design: Crafting Rich Experiences with Progressive Enhancement*, दूसरा संस्करण, New Riders, 2015।
- Jeremy Keith, *Resilient Web Design*, 2016। <https://resilientwebdesign.com/>
- Government Digital Service, “Using progressive enhancement”, GOV.UK Service Manual। <https://www.gov.uk/service-manual/technology/using-progressive-enhancement>
- MDN Web Docs, “Progressive enhancement” (शब्दावली)। <https://developer.mozilla.org/en-US/docs/Glossary/Progressive_Enhancement>
- SvelteKit दस्तावेज़ीकरण, “Form actions”। <https://svelte.dev/docs/kit/form-actions>
- Wikipedia, “Progressive enhancement”। <https://en.wikipedia.org/wiki/Progressive_enhancement>
