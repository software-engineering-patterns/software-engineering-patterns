---
title: मैजिक पुशबटन
slug: मैजिक-पुशबटन
category: anti-patterns
kind: anti-pattern
summary: "एक screen का सारा business तर्क एक अकेले button के click handler के अंदर चलता है, इसलिए user को इसे दबाने तक कोई मदद नहीं मिलती और तर्क को user interface के बिना पुन: उपयोग या परीक्षण नहीं किया जा सकता।"
aliases:
  - मैजिक पुशबटन
  - जादुई बटन
  - स्मार्ट यूआई
  - क्लिक हैंडलर में तर्क
  - Magic Pushbutton
  - Smart UI
  - Logic in the click handler
tags:
  - user-interface
  - separation-of-concerns
  - coupling
  - usability
  - testability
related:
  - मॉडल-व्यू-प्रेज़ेंटर
  - मॉडल-व्यू-कंट्रोलर
  - प्रेज़ेंटेशन-मॉडल
  - पैसिव-व्यू
  - सर्विस-लेयर
  - सरोकारों-का-पृथक्करण
  - गॉड-ऑब्जेक्ट
  - ऑप्टिमिस्टिक-ui
---
# मैजिक पुशबटन

## सारांश

एक magic pushbutton एक user interface है जहाँ form inputs का एक निष्क्रिय grid है और सारा वास्तविक काम एक “Save” या “Submit” button से जुड़े एक event handler में होता है। validation, गणना, persistence, और navigation उस handler में inline लिखे जाते हैं, इसलिए screen और [business logic](https://en.wikipedia.org/wiki/Business_logic) समय में ठीक एक बिंदु पर छूते हैं: click। user सब कुछ अंधा भरता है, और वह कोड जो तय करता है कि उनका input स्वीकार्य है या नहीं उस button के अंदर के अलावा कहीं नहीं चल सकता।

## अन्य नाम

नाम anti-pattern पर Wikipedia लेख से आता है, जो एक सिस्टम का वर्णन करता है जो user interface और business तर्क में विभाजित है जो एक अकेले बिंदु के ज़रिए coupled हैं। Eric Evans *Domain-Driven Design* (2003) में architectural संस्करण को Smart UI के रूप में वर्णित करते हैं: सारा business तर्क user interface में रखना, जिसे वे एक जानबूझकर, सीमित चुनाव के रूप में प्रस्तुत करते हैं जो एक समृद्ध domain model को बाहर करता है। लोग “click handler में तर्क”, “code-behind soup”, या “form-driven design” भी कहते हैं।

## लक्षण

- **एक handler, सैकड़ों पंक्तियाँ।** `submitButton_Click`, `onSubmit`, या `handleSave` input fields पढ़ता है, उन्हें parse करता है, नियम जाँचता है, योग की गणना करता है, storage पर लिखता है, और संदेश दिखाता है, सब क्रम में।
- **त्रुटियाँ केवल submit के बाद दिखती हैं।** user तीन मिनट टाइप करता है, button click करता है, और एक field के लिए “Postal code invalid” वापस पाता है जिसे उन्होंने बहुत पहले समाप्त किया। टाइप करते समय कुछ भी प्रतिक्रिया नहीं करता।
- **fields के बीच कोई मार्गदर्शन नहीं।** एक प्रारंभिक field में एक चुनाव एक बाद वाले में विकल्पों को संकीर्ण नहीं कर सकता, क्योंकि जो नियम संबंध के बारे में जानते हैं वे submit handler में रहते हैं और अभी तक नहीं चले।
- **business नियम screen पढ़ते हैं।** कोड जो एक discount तय करता है एक typed मान के बजाय `document.querySelector("#qty").value` या `Edit1.Text` को संदर्भित करता है।
- **screens में डुप्लिकेट तर्क।** वही validation “new order” button, “edit order” button, और bulk import button में कॉपी किया जाता है, छोटे अंतरों के साथ जिनका किसी ने इरादा नहीं किया।
- **परीक्षण browser चलाते हैं।** यह जाँचने का एकमात्र तरीका कि एक discount नियम काम करता है एक end-to-end परीक्षण है जो form भरता है और click करता है, क्योंकि call करने के लिए कोई function नहीं।
- **handler module में सबसे अधिक संपादित कोड है।** हर नया field या नियम उसी स्थान पर उतरता है, एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) की तरह जो संयोग से एक function है।

## कारण

- **tooling जो इसे पुरस्कृत करती है।** [rapid application development](https://en.wikipedia.org/wiki/Rapid_application_development) परंपरा में visual designers (Visual Basic, Delphi, WinForms, प्रारंभिक ASP.NET Web Forms) आपको एक button पर double-click करने और एक ख़ाली handler में उतरने देते हैं। सबसे कम प्रतिरोध का पथ वहाँ टाइप करना शुरू करना है, और Wikipedia लेख का अपना उदाहरण एक Delphi click handler है जो सीधे registry पर लिखता है।
- **form को एक काग़ज़ी दस्तावेज़ के रूप में सोचना।** काग़ज़ पर एक [form](https://en.wikipedia.org/wiki/Form_(document)) पूरा भरा जाता है और फिर सौंपा जाता है। उस मानसिक model को software में कॉपी करना एक screen उत्पन्न करता है जो केवल अंत में “कुछ करती है”।
- **समय-सारणी दबाव और user अनुभव पर कम भार।** एक handler सरल दिखता है। जटिलता इसके अंदर छिपी है, और लागत users पर पड़ती है जिन्हें एक देर से अस्वीकृति के बाद data फिर से टाइप करना पड़ता है।
- **तर्क के रहने का कोई स्थान नहीं।** अगर project में कोई model, presenter, या [सर्विस लेयर](../सर्विस-लेयर/) नहीं, तो handler एकमात्र उपलब्ध घर है।
- **server-केंद्रित अनुरोध handling।** क्लासिक अनुरोध और response web apps स्वाभाविक रूप से POST पर validate करते थे। जो टीमें समृद्ध clients पर गईं उन्होंने वही आकार रखा और एक JavaScript handler जोड़ा जो browser में POST का काम करता है।

## परिणाम

- **ख़राब उपयोगिता।** users ग़लतियों के बारे में देर से और उस स्थान से दूर सीखते हैं जहाँ उन्होंने उन्हें किया, जो त्रुटि रोकथाम पर और users को त्रुटियों को पहचानने और उनसे उबरने में मदद करने पर Jakob Nielsen के उपयोगिता heuristics में मार्गदर्शन का उल्लंघन करता है। नौसिखिए और कभी-कभार users सबसे अधिक पीड़ित होते हैं, क्योंकि विशेषज्ञ और सिस्टम के अपने developers शायद ही कभी वे ग़लतियाँ करते हैं जिन्हें form दंडित करता है।
- **कालिक coupling।** user interface में सब कुछ click से पहले होना चाहिए, और हर नियम इसके बाद होना चाहिए। आप handler को फिर से संरचित किए बिना user की मदद के लिए एक नियम जल्दी, या इसे batch करने के लिए देर से नहीं चला सकते।
- **कम cohesion।** असंबंधित features handler को केवल इसलिए साझा करते हैं क्योंकि उन्हें रखने के लिए कहीं और नहीं। tax नियमों में एक बदलाव navigation तोड़ सकता है।
- **अपरीक्षणीय नियम।** business नियम DOM पहुँच और network calls से उलझे हैं, इसलिए unit परीक्षण अव्यावहारिक हैं। महत्वपूर्ण तर्क का coverage पतला है भले ही end-to-end परीक्षण असंख्य हों।
- **कोई पुन: उपयोग नहीं।** एक अन्य channel (एक mobile app, एक सार्वजनिक API, एक batch import) को वही नियम चाहिए और एक प्रति मिलती है, जो बहती है।
- **बदलने में कठिन screens।** layout को फिर से डिज़ाइन करने का मतलब उसी कोड को संपादित करना है जो कीमतों की गणना करता है, इसलिए दृश्य बदलाव business जोखिम ले जाते हैं।

## उदाहरण

एक छोटा business app कर्मचारियों को एक shipping quote बनाने देता है। form में एक गंतव्य देश, एक वज़न, एक घोषित मूल्य, और एक insurance checkbox है। सब कुछ तब होता है जब “Get quote and save” button click किया जाता है।

```typescript
// quote-form.ts (browser, compiled with lib: ["dom", "es2022"])
const form = document.querySelector<HTMLFormElement>("#quote-form")!;
const saveButton = document.querySelector<HTMLButtonElement>("#save-quote")!;
const message = document.querySelector<HTMLParagraphElement>("#message")!;

saveButton.addEventListener("click", async (event) => {
  event.preventDefault();
  const country = (form.elements.namedItem("country") as HTMLSelectElement).value;
  const weightText = (form.elements.namedItem("weightKg") as HTMLInputElement).value;
  const valueText = (form.elements.namedItem("declaredValue") as HTMLInputElement).value;
  const insured = (form.elements.namedItem("insured") as HTMLInputElement).checked;

  // Validation, discovered only now
  const weight = Number(weightText);
  if (!country) { message.textContent = "Choose a destination."; return; }
  if (!Number.isFinite(weight) || weight <= 0) { message.textContent = "Weight must be positive."; return; }
  if (weight > 30 && country !== "US") { message.textContent = "International parcels are limited to 30 kg."; return; }
  const declared = Number(valueText);
  if (insured && (!Number.isFinite(declared) || declared <= 0)) {
    message.textContent = "Insured parcels need a declared value."; return;
  }

  // Pricing rules, inline
  let cents = country === "US" ? 899 : 2_499;
  cents += Math.ceil(weight) * (country === "US" ? 120 : 450);
  if (insured) cents += Math.max(300, Math.round(declared * 100 * 0.015));

  // Persistence and navigation
  const response = await fetch("/api/quotes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ country, weight, declared, insured, cents }),
  });
  if (!response.ok) { message.textContent = "Could not save the quote."; return; }
  const { id } = (await response.json()) as { id: string };
  window.location.assign(`/quotes/${id}`);
});
```

देखें कि user क्या अनुभव करता है। वे Canada चुनते हैं, 35 kg टाइप करते हैं, insurance पर tick करते हैं, और केवल click करने के बाद सीखते हैं कि वज़न सीमा लागू होती है। वे save होने तक कभी कीमत नहीं देखते। pricing नियम browser में रहता है जहाँ कोई भी post होने से पहले `cents` मान संपादित कर सकता है, और back-office import tool के पास उन्हीं नियमों की अपनी प्रति है, थोड़ी अलग। “30 kg से अधिक के अंतरराष्ट्रीय parcels अस्वीकृत हैं” का परीक्षण करने के लिए, आपको एक browser चाहिए।

## रीफ़ैक्टर किया गया समाधान

सुधार [separate the concerns](https://en.wikipedia.org/wiki/Separation_of_concerns) करना है: नियमों को एक घर दें जो screen के बारे में नहीं जानता, screen को एक पतली परत दें जो user events को उस घर पर calls में बदलती है, और नियमों को जितनी जल्दी वे उपयोगी हो सकें चलाएँ। Martin Fowler सामान्य विचार को Separated Presentation कहते हैं; [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/), [प्रेज़ेंटेशन मॉडल](../प्रेज़ेंटेशन-मॉडल/), और [पैसिव व्यू](../पैसिव-व्यू/) इसे करने के ठोस तरीके हैं।

```typescript
// quote-rules.ts: pure, shared by the browser and the server.
export type Country = "US" | "CA" | "MX" | "GB";
export interface QuoteInput { country?: Country; weightKg?: number; declaredValue?: number; insured: boolean }
export type FieldErrors = Partial<Record<"country" | "weightKg" | "declaredValue", string>>;

export function validateQuote(input: QuoteInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.country) errors.country = "Choose a destination.";
  if (input.weightKg !== undefined) {
    if (!(input.weightKg > 0)) errors.weightKg = "Weight must be positive.";
    else if (input.country && input.country !== "US" && input.weightKg > 30) {
      errors.weightKg = "International parcels are limited to 30 kg.";
    }
  }
  if (input.insured && !(input.declaredValue !== undefined && input.declaredValue > 0)) {
    errors.declaredValue = "Insured parcels need a declared value.";
  }
  return errors;
}

export function priceQuoteCents(input: Required<QuoteInput>): number {
  const domestic = input.country === "US";
  let cents = domestic ? 899 : 2_499;
  cents += Math.ceil(input.weightKg) * (domestic ? 120 : 450);
  if (input.insured) cents += Math.max(300, Math.round(input.declaredValue * 100 * 0.015));
  return cents;
}

// quote-presenter.ts: owns screen state, knows nothing about the DOM.
export interface QuoteView {
  showErrors(errors: FieldErrors): void;
  showPrice(cents: number | null): void;
  setSaveEnabled(enabled: boolean): void;
  goToQuote(id: string): void;
  showMessage(text: string): void;
}

export class QuotePresenter {
  private input: QuoteInput = { insured: false };

  constructor(
    private readonly view: QuoteView,
    private readonly saveQuote: (input: Required<QuoteInput>) => Promise<{ id: string }>,
  ) {}

  change(patch: Partial<QuoteInput>): void {
    this.input = { ...this.input, ...patch };
    const errors = validateQuote(this.input);
    this.view.showErrors(errors);
    const complete = this.completeInput();
    const ok = complete !== null && Object.keys(errors).length === 0;
    this.view.showPrice(ok ? priceQuoteCents(complete) : null);
    this.view.setSaveEnabled(ok);
  }

  async save(): Promise<void> {
    const complete = this.completeInput();
    if (!complete || Object.keys(validateQuote(complete)).length > 0) return;
    try {
      const { id } = await this.saveQuote(complete);
      this.view.goToQuote(id);
    } catch {
      this.view.showMessage("Could not save the quote. Your entries are kept; try again.");
    }
  }

  private completeInput(): Required<QuoteInput> | null {
    const { country, weightKg, insured } = this.input;
    if (!country || weightKg === undefined) return null;
    return { country, weightKg, insured, declaredValue: this.input.declaredValue ?? 0 };
  }
}

// quote-form.ts: the view only forwards events and renders.
const presenter = new QuotePresenter(domQuoteView(), async (input) => {
  const res = await fetch("/api/quotes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input), // the server recomputes the price with the same rules
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as { id: string };
});

const field = <T extends HTMLElement>(name: string) => document.querySelector<T>(`[name="${name}"]`)!;
field<HTMLSelectElement>("country").addEventListener("change", (e) =>
  presenter.change({ country: (e.target as HTMLSelectElement).value as Country }));
field<HTMLInputElement>("weightKg").addEventListener("input", (e) =>
  presenter.change({ weightKg: (e.target as HTMLInputElement).valueAsNumber }));
field<HTMLInputElement>("declaredValue").addEventListener("input", (e) =>
  presenter.change({ declaredValue: (e.target as HTMLInputElement).valueAsNumber }));
field<HTMLInputElement>("insured").addEventListener("change", (e) =>
  presenter.change({ insured: (e.target as HTMLInputElement).checked }));
document.querySelector("#save-quote")!.addEventListener("click", () => void presenter.save());

declare function domQuoteView(): QuoteView; // sets textContent, aria-invalid, disabled, location
```

अब user Canada चुनने के बाद 35 टाइप करते ही वज़न सीमा देखता है, और live कीमत जैसे-जैसे वे आगे बढ़ते हैं update होती है। नियम सादे functions हैं, इसलिए एक unit परीक्षण एक पंक्ति है: `validateQuote({ country: "CA", weightKg: 35, insured: false })`। presenter एक नकली view और एक नकली save function के साथ परीक्षण योग्य है, कोई browser आवश्यक नहीं। server `priceQuoteCents` import करता है और client पर भरोसा करने के बजाय कीमत की फिर से गणना करता है, इसलिए import tool और API एक implementation साझा करते हैं।

एक मौजूदा screen के लिए एक सुरक्षित migration पथ:

1. **पहले नियम निकालें।** [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का उपयोग करते हुए, हर validation और गणना को handler से बाहर typed मान लेने वाले शुद्ध functions में खींचें। handler को उन्हें call करते रखें, ताकि व्यवहार अपरिवर्तित रहे।
2. **नियमों को वहाँ ले जाएँ जहाँ हर channel पहुँच सके।** उन्हें एक साझा module में या server पर एक [सर्विस लेयर](../सर्विस-लेयर/) के पीछे रखें। server को हमेशा फिर से validate करना चाहिए: browser में प्रारंभिक प्रतिक्रिया एक सुविधा है, कभी एक सुरक्षा सीमा नहीं।
3. **एक presenter या view model प्रस्तुत करें** जो screen की स्थिति का स्वामी है और हर बदलाव पर नियमों को call करता है।
4. **field events को presenter से जोड़ें**, फिर button handler को “save call करें” तक सिकोड़ें।
5. **अन्य screens और tools में डुप्लिकेट हटाएँ** जब वे साझा नियमों को call करें।

हर keystroke को एक server round trip के साथ validate करने की ओर न झूलें। हर बदलाव पर सस्ती जाँचें स्थानीय रूप से चलाएँ, महँगी या आधिकारिक जाँचें (stock, credit, address lookup) blur पर या एक debounce के साथ चलाएँ, और अंतिम submit को अधिकार के रूप में रखें।

## कब उपयोग करें

- **फेंकने योग्य उपकरण और प्रोटोटाइप।** दो डेवलपरों द्वारा एक महीने के लिए उपयोग किए एक आंतरिक एडमिन पेज को एक प्रेज़ेंटर की ज़रूरत नहीं। इवान्स स्मार्ट यूआई के लिए यही बिंदु बनाते हैं: कम तर्क वाले सरल एप्लिकेशन के लिए, यह जल्दी डिलीवर करता है।
- **वास्तव में एक-बार के फ़ॉर्म।** एक लॉगिन फ़ॉर्म या एक अकेले खोज बॉक्स में एक इनपुट और एक क्रिया है। फ़ील्ड के बीच मार्गदर्शन करने के लिए कुछ नहीं।
- **पतले हैंडलर जो केवल कुछ और कॉल करते हैं।** एक क्लिक हैंडलर जो मान इकट्ठा करता है और एक अच्छी तरह परीक्षित सेवा मेथड को कॉल करता है ठीक है। एंटी-पैटर्न हैंडलर में तर्क है, बटन नहीं।
- **फ़ॉर्म जहाँ सर्वर को एक साथ सब कुछ तय करना होगा।** कुछ निर्णय (धोखाधड़ी जाँच, सीट आरक्षण) वैध रूप से केवल जमा करने पर होते हैं। तब भी, नियम को सर्वर पर और हैंडलर को पतला रखें।

## कब उपयोग न करें

- **लंबे या बहु-चरण forms।** checkout, insurance दावे, onboarding, और tax forms को प्रारंभिक प्रतिक्रिया और आश्रित fields चाहिए।
- **channels में साझा नियम।** अगर एक mobile app, एक API, या एक import job को वही validation या pricing चाहिए, तो तर्क किसी एक screen के बाहर रहना चाहिए।
- **सार्वजनिक-सामने या कभी-कभार users।** जो लोग सिस्टम का रोज़ उपयोग नहीं करते वे अधिक ग़लतियाँ करते हैं और एक देर से अस्वीकृति के बाद जल्दी हार मान लेते हैं।
- **नियम जो अक्सर बदलते हैं।** pricing और पात्रता business के साथ बदलती है; उन्हें unit परीक्षण चाहिए, जो एक click handler आसानी से नहीं रख सकता।
- **कुछ भी सुरक्षा-प्रासंगिक।** कीमतों, permissions, या सीमाओं की गणना केवल एक browser handler में करना user को परिणाम बदलने देता है।

## संबंधित पैटर्न

- [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/): सबसे सीधा इलाज; presenter तर्क को handler से बाहर ले जाता है और view पतला हो जाता है।
- [प्रेज़ेंटेशन मॉडल](../प्रेज़ेंटेशन-मॉडल/) और [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/): screen स्थिति और व्यवहार को एक परीक्षण योग्य object में रखते हैं जिससे view bind होता है।
- [पैसिव व्यू](../पैसिव-व्यू/): view को पतला करने का चरम रूप, उपयोगी जब आप user interface में लगभग कोई अपरीक्षित कोड नहीं चाहते।
- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): domain तर्क से presentation का मूल पृथक्करण।
- [सर्विस लेयर](../सर्विस-लेयर/): business operations को एक अकेला घर देता है जिसे हर screen और channel call करता है।
- [सरोकारों का पृथक्करण](../सरोकारों-का-पृथक्करण/): वह सिद्धांत जिसका magic pushbutton उल्लंघन करता है।
- [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): class-स्तरीय रिश्तेदार; एक magic pushbutton handler अक्सर god object का सामने का दरवाज़ा है।
- [ऑप्टिमिस्टिक UI](../ऑप्टिमिस्टिक-ui/): एक क्रिया के बाद प्रतिक्रियाशीलता के बारे में एक अलग user interface तकनीक; यह एक handler में फँसे तर्क को ठीक नहीं करती, लेकिन यह एक presenter के साथ अच्छी तरह जुड़ती है।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Magic pushbutton”। <https://en.wikipedia.org/wiki/Magic_pushbutton>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। Smart UI दृष्टिकोण, यह कब स्वीकार्य है, और यह एक model-driven डिज़ाइन को क्यों बाहर करता है इसका वर्णन करता है। <https://www.domainlanguage.com/ddd/>
- Martin Fowler, “GUI Architectures”, 2006। forms और controls, MVC, और MVP का पता लगाता है, और widgets में तर्क का परीक्षण करना कठिन क्यों है। <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, “Separated Presentation”। <https://martinfowler.com/eaaDev/SeparatedPresentation.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Service Layer और domain तर्क से presentation के पृथक्करण को कवर करता है। <https://martinfowler.com/books/eaa.html>
- Michael Feathers, “The Humble Dialog Box”, Object Mentor, 2002। dialogs से तर्क को बाहर ले जाने पर एक प्रारंभिक लेख ताकि इसका परीक्षण हो सके।
- Jakob Nielsen, “10 Usability Heuristics for User Interface Design”, Nielsen Norman Group। <https://www.nngroup.com/articles/ten-usability-heuristics/>
- Alan Cooper, Robert Reimann, David Cronin, और Christopher Noessel, *About Face: The Essentials of Interaction Design*, चौथा संस्करण, Wiley, 2014। forms, प्रतिक्रिया, और modal त्रुटि संदेशों से बचने पर मार्गदर्शन।
- Wikipedia, “Anti-pattern”। <https://en.wikipedia.org/wiki/Anti-pattern>
