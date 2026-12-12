---
title: मीडिएटर
slug: मीडिएटर
category: object-oriented-design
kind: pattern
summary: ऑब्जेक्ट के एक समूह के बीच की अंतःक्रियाओं को एक समन्वयकारी ऑब्जेक्ट से होकर भेजें, ताकि ऑब्जेक्ट एक-दूसरे को सीधे रेफ़र करना बंद कर दें।
aliases:
  - डायरेक्टर
  - कोऑर्डिनेटर
  - Director
  - Coordinator
tags:
  - gof
  - behavioral
  - decoupling
  - user-interface
related:
  - ऑब्ज़र्वर
  - फ़साड
  - ऑर्केस्ट्रेशन
  - मैसेज-ब्रोकर
  - प्रोसेस-मैनेजर
  - मॉडल-व्यू-प्रेज़ेंटर
  - कमांड
  - गॉड-ऑब्जेक्ट
---
# मीडिएटर

## सारांश

मीडिएटर ऐसे ऑब्जेक्ट के उलझे जाल को, जो सभी एक-दूसरे के बारे में जानते हैं, एक तारे से बदल देता है: हर ऑब्जेक्ट (एक सहकर्मी) केवल एक मीडिएटर से बात करता है, और मीडिएटर तय करता है कि और किसे प्रतिक्रिया देनी है। अंतःक्रिया के नियम, जो हर प्रतिभागी में बिखरे थे, अब एक जगह रहते हैं जिसे आप पढ़ और बदल सकते हैं। पारंपरिक मामला एक फ़ॉर्म है जिसके फ़ील्ड एक-दूसरे पर निर्भर हैं; यही विचार बढ़कर मैसेज ब्रोकर और सर्विस ऑर्केस्ट्रेटर तक पहुँचता है।

## अन्य नाम

डायरेक्टर (Director), [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) पुस्तक के डायलॉग “director” उदाहरण से। कोऑर्डिनेटर (Coordinator) और कंट्रोलर आम अनौपचारिक नाम हैं। कई .NET लाइब्रेरी “mediator” का उपयोग हैंडलर तक रिक्वेस्ट भेजने वाले एक इन-प्रोसेस डिस्पैचर के लिए करती हैं, जो एक संबंधित लेकिन संकीर्ण विचार है जिस पर नीचे चर्चा की गई है।

## उद्देश्य

एक ऐसा ऑब्जेक्ट परिभाषित करना जो यह समाहित करता है कि ऑब्जेक्ट का एक सेट कैसे अंतःक्रिया करता है। मीडिएटर ऑब्जेक्ट को एक-दूसरे को स्पष्ट रूप से रेफ़र करने से रोककर ढीली [कपलिंग](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) को बढ़ावा देता है, और आपको उनकी अंतःक्रिया को स्वतंत्र रूप से बदलने देता है। यह पुस्तक के शब्द हैं, और अब भी लक्ष्य का सबसे स्पष्ट कथन: सहकर्मी पुनः उपयोग योग्य बने रहते हैं क्योंकि वे कैसे सहयोग करते हैं, इसका ज्ञान कहीं और रहता है।

## समस्या

किसी ऑनलाइन दुकान के चेकआउट फ़ॉर्म पर विचार करें। इसमें एक देश चयनकर्ता, एक क्षेत्र चयनकर्ता, एक शिपिंग विधि चयनकर्ता, एक प्रोमो कोड फ़ील्ड, एक गिफ़्ट संदेश फ़ील्ड के साथ “यह एक उपहार है” चेकबॉक्स, और एक Pay बटन है। फ़ील्ड स्वतंत्र नहीं हैं:

- देश बदलने से क्षेत्रों की सूची फिर से लोड होती है, क्षेत्र अब लागू न हो तो साफ़ हो जाता है, और बिना क्षेत्रों वाले देशों के लिए क्षेत्र चयनकर्ता अक्षम हो जाता है।
- देश यह भी तय करता है कि कौन-सी शिपिंग विधियाँ मौजूद हैं। Express हर जगह उपलब्ध नहीं है, और एक मौजूदा चयन अमान्य हो सकता है।
- गिफ़्ट संदेश फ़ील्ड केवल तब सक्षम होता है जब गिफ़्ट चेकबॉक्स चिह्नित हो, और अचिह्नित होने पर साफ़ हो जाता है।
- एक अज्ञात प्रोमो कोड एक एरर दिखाता है।
- Pay केवल तब सक्षम होता है जब हर आवश्यक फ़ील्ड मान्य हो।

पहले संस्करण ने यह लॉजिक विजेट के चेंज हैंडलर में रखा। देश चयनकर्ता क्षेत्र चयनकर्ता, शिपिंग चयनकर्ता और Pay बटन के रेफ़रेंस रखता था। प्रोमो फ़ील्ड Pay बटन का रेफ़रेंस रखता था। गिफ़्ट चेकबॉक्स संदेश फ़ील्ड और Pay बटन के रेफ़रेंस रखता था। हर नए नियम ने एक और रेफ़रेंस जोड़ा। छह विजेट के साथ, उनके बीच तीस तक संभावित दिशात्मक कड़ियाँ हैं, और टीम ने एक दर्जन जोड़ दी थीं।

परिणाम अनुमानित थे। देश चयनकर्ता को अकाउंट सेटिंग पेज पर पुनः उपयोग नहीं किया जा सकता था, क्योंकि वह एक ऐसे शिपिंग चयनकर्ता से बात करने पर अड़ा था जो उस पेज पर नहीं था। “क्या फ़ॉर्म पूरा है?” वाला लॉजिक चार हैंडलर में दोहराया गया था और उनमें से एक में असहमत था, इसलिए Pay कभी-कभी बिना शिपिंग विधि के सक्षम हो जाता था। यह समझने के लिए कि ग्राहक के देश बदलने पर क्या होता है, आपको हर हैंडलर पढ़ना पड़ता था।

## संदर्भ और प्रभावी कारक

- **ऑब्जेक्ट को जटिल, सुपरिभाषित तरीकों से सहयोग करना पड़ता है।** एक में बदलाव कई दूसरों तक लहर की तरह फैलते हैं।
- **सीधे रेफ़रेंस हर ऑब्जेक्ट का पुनः उपयोग कठिन बनाते हैं।** जो विजेट अपने पड़ोसियों को जानता है, वह केवल उन्हीं पड़ोसियों के साथ काम करता है।
- **अंतःक्रिया के नियम ऑब्जेक्ट से अधिक बार बदलते हैं।** फ़ील्ड स्थिर हैं; उनके बारे में बिज़नेस नियम नहीं।
- **सहयोग का लॉजिक एक जगह पढ़ने योग्य होना चाहिए।** “Pay कब सक्षम होता है?” जैसे प्रश्नों का एक ही जवाब होना चाहिए।
- **लॉजिक को केंद्रीकृत करना जटिलता को केंद्रित करता है।** सब कुछ जानने वाला एक समन्वयक सिस्टम की सबसे बड़ी, सबसे नाज़ुक क्लास बन सकता है।

## समाधान

एक मीडिएटर ऑब्जेक्ट लाएँ जो सभी सहकर्मियों को जानता है। हर सहकर्मी केवल मीडिएटर का रेफ़रेंस रखता है। जब किसी सहकर्मी के साथ कुछ होता है (एक वैल्यू बदलती है, एक बटन क्लिक होता है), तो वह मीडिएटर को बताता है। मीडिएटर तय करता है कि इसका क्या अर्थ है और उन सहकर्मियों को कॉल करता है जिन्हें प्रतिक्रिया देनी है। सहकर्मी कभी एक-दूसरे को कॉल नहीं करते।

प्रतिभागी हैं:

- **मीडिएटर**: वह इंटरफ़ेस जिसका उपयोग सहकर्मी इवेंट की सूचना देने के लिए करते हैं, जैसे `notify(sender, event)`।
- **कंक्रीट मीडिएटर**: सहयोग के नियम लागू करता है और सहकर्मियों के रेफ़रेंस रखता है, जैसे `CheckoutForm`।
- **सहकर्मी**: भाग लेने वाले ऑब्जेक्ट, जैसे `SelectField`, `TextField`, `Checkbox` और `Button`। हर एक अपने मीडिएटर को जानता है और अपने साथियों के बारे में कुछ नहीं।

संबंधों की संख्या संभावित रूप से n गुणा (n घटा 1) साथी कड़ियों से घटकर मीडिएटर तक n कड़ियाँ रह जाती है। अंतःक्रिया का प्रोटोकॉल कई छोटे टुकड़ों से एक ऑब्जेक्ट में चला जाता है। उस ऑब्जेक्ट को उन्हीं सहकर्मियों को अलग व्यवहार देने के लिए बदला या सबक्लास किया जा सकता है, और हर सहकर्मी को वहाँ पुनः उपयोग किया जा सकता है जहाँ एक अलग मीडिएटर दिया गया हो।

मीडिएटर को अक्सर [ऑब्ज़र्वर](../ऑब्ज़र्वर/) के साथ भ्रमित किया जाता है, और दोनों अक्सर साथ काम करते हैं। ऑब्ज़र्वर में, एक सब्जेक्ट जिसने भी सब्सक्राइब किया उसे बदलाव प्रसारित करता है, और सब्जेक्ट नहीं जानता या परवाह करता कि सब्सक्राइबर क्या करते हैं। मीडिएटर में, समन्वयक ठीक-ठीक जानता है कि कौन भाग लेता है और सक्रिय रूप से उन्हें निर्देशित करता है। सहकर्मी आमतौर पर ऑब्ज़र्वर-शैली के इवेंट से मीडिएटर को सूचित करते हैं, और फिर मीडिएटर सीधी कॉल करता है।

## संरचना

```mermaid
classDiagram
    class Mediator {
        <<interface>>
        +notify(sender, event)
    }
    class CheckoutForm {
        +country: SelectField
        +region: SelectField
        +shipping: SelectField
        +promo: TextField
        +pay: Button
        +notify(sender, event)
    }
    class Widget {
        <<abstract>>
        -mediator: Mediator
        #emit(event)
    }
    class SelectField
    class TextField
    class Checkbox
    class Button
    Mediator <|.. CheckoutForm
    Widget <|-- SelectField
    Widget <|-- TextField
    Widget <|-- Checkbox
    Widget <|-- Button
    Widget --> Mediator : reports to
    CheckoutForm --> SelectField : directs
    CheckoutForm --> TextField : directs
    CheckoutForm --> Checkbox : directs
    CheckoutForm --> Button : directs
```

हर विजेट एक छोटी बेस क्लास को विस्तारित करता है जो एक `Mediator` का रेफ़रेंस रखती है और उसे इवेंट भेजती है। `CheckoutForm` मीडिएटर को लागू करता है, विजेट का मालिक है, और इस बारे में हर नियम रखता है कि वे एक-दूसरे को कैसे प्रभावित करते हैं। विजेट से निकलने वाले तीर केवल मीडिएटर इंटरफ़ेस की ओर इशारा करते हैं, और यही उन्हें पुनः उपयोग योग्य रखता है।

## उदाहरण

सहकर्मी सामान्य विजेट हैं जिन्हें चेकआउट का कोई ज्ञान नहीं। यहाँ वे सादे ऑब्जेक्ट हैं ताकि उदाहरण कहीं भी चले; एक ब्राउज़र में वे DOM एलिमेंट को लपेटेंगे।

```typescript
type UiEvent = "change" | "click";

interface Mediator {
  notify(sender: Widget, event: UiEvent): void;
}

abstract class Widget {
  enabled = true;
  private mediator?: Mediator;

  constructor(readonly name: string) {}

  attach(mediator: Mediator): void {
    this.mediator = mediator;
  }

  protected emit(event: UiEvent): void {
    this.mediator?.notify(this, event);
  }
}

class SelectField extends Widget {
  private current: string | null = null;
  private choices: readonly string[] = [];

  get value(): string | null { return this.current; }
  get options(): readonly string[] { return this.choices; }

  setOptions(options: readonly string[]): void {
    this.choices = options;
    if (this.current !== null && !options.includes(this.current)) this.current = null;
  }

  select(value: string): void {
    if (!this.enabled || !this.choices.includes(value)) throw new Error(`cannot select ${value} in ${this.name}`);
    this.current = value;
    this.emit("change");
  }
}

class TextField extends Widget {
  value = "";
  error: string | null = null;

  type(text: string): void {
    if (!this.enabled) return;
    this.value = text;
    this.emit("change");
  }
}

class Checkbox extends Widget {
  checked = false;

  toggle(): void {
    this.checked = !this.checked;
    this.emit("change");
  }
}

class Button extends Widget {
  click(): void {
    if (this.enabled) this.emit("click");
  }
}
```

चेकआउट का सारा ज्ञान मीडिएटर में रहता है। `notify` और `refresh` पढ़ने से आपको वह सब पता चल जाता है जो फ़ॉर्म करता है:

```typescript
const REGIONS: Readonly<Record<string, readonly string[]>> = {
  US: ["CA", "NY", "TX", "WA"],
  CA: ["BC", "ON", "QC"],
  DE: [],
};
const SHIPPING: Readonly<Record<string, readonly string[]>> = {
  US: ["ground", "express", "overnight"],
  CA: ["ground", "express"],
  DE: ["international"],
};
const PROMO_CODES = new Set(["WINTER10", "FREESHIP"]);

interface CheckoutSelection {
  country: string;
  region: string | null;
  shipping: string;
  promoCode: string | null;
  giftMessage: string | null;
}

class CheckoutForm implements Mediator {
  readonly country = new SelectField("country");
  readonly region = new SelectField("region");
  readonly shipping = new SelectField("shipping");
  readonly promo = new TextField("promo");
  readonly gift = new Checkbox("gift");
  readonly giftMessage = new TextField("giftMessage");
  readonly pay = new Button("pay");

  constructor(private readonly onSubmit: (selection: CheckoutSelection) => void) {
    for (const widget of [this.country, this.region, this.shipping, this.promo, this.gift, this.giftMessage, this.pay]) {
      widget.attach(this);
    }
    this.country.setOptions(Object.keys(REGIONS));
    this.refresh();
  }

  notify(sender: Widget, event: UiEvent): void {
    switch (sender) {
      case this.country: {
        const code = this.country.value ?? "";
        this.region.setOptions(REGIONS[code] ?? []);
        this.shipping.setOptions(SHIPPING[code] ?? []);
        break;
      }
      case this.promo: {
        const code = this.promo.value.trim().toUpperCase();
        this.promo.error = code === "" || PROMO_CODES.has(code) ? null : "Unknown promo code";
        break;
      }
      case this.gift:
        if (!this.gift.checked) this.giftMessage.value = "";
        break;
      case this.pay:
        if (event === "click") this.onSubmit(this.selection());
        return;
    }
    this.refresh();
  }

  private refresh(): void {
    this.region.enabled = this.region.options.length > 0;
    this.shipping.enabled = this.shipping.options.length > 0;
    this.giftMessage.enabled = this.gift.checked;
    this.pay.enabled = this.isComplete();
  }

  private isComplete(): boolean {
    return (
      this.country.value !== null &&
      (!this.region.enabled || this.region.value !== null) &&
      this.shipping.value !== null &&
      this.promo.error === null &&
      this.giftMessage.value.length <= 200
    );
  }

  private selection(): CheckoutSelection {
    const country = this.country.value;
    const shipping = this.shipping.value;
    if (country === null || shipping === null) throw new Error("form is incomplete");
    return {
      country,
      region: this.region.value,
      shipping,
      promoCode: this.promo.value.trim().toUpperCase() || null,
      giftMessage: this.gift.checked ? this.giftMessage.value : null,
    };
  }
}
```

फ़ॉर्म चलाने से लहर जैसे प्रभाव दिखते हैं, सब एक ऑब्जेक्ट द्वारा संचालित:

```typescript
const form = new CheckoutForm((selection) => console.log("submitting", selection));

form.pay.enabled;                 // false
form.country.select("CA");
form.region.options;              // ["BC", "ON", "QC"]
form.region.select("ON");
form.shipping.select("express");
form.pay.enabled;                 // true

form.promo.type("WINTER1");
form.promo.error;                 // "Unknown promo code"
form.pay.enabled;                 // false
form.promo.type("winter10");

form.country.select("DE");        // region cleared and disabled; "express" not offered, so shipping cleared
form.pay.enabled;                 // false
form.shipping.select("international");

form.gift.toggle();
form.giftMessage.type("Happy holidays, Sam!");
form.pay.click();
// submitting { country: "DE", region: null, shipping: "international", promoCode: "WINTER10", giftMessage: "Happy holidays, Sam!" }
```

`SelectField` को अब एक अलग मीडिएटर के साथ अकाउंट सेटिंग पेज पर पुनः उपयोग किया जा सकता है, और “Pay को एक शिपिंग विधि चाहिए” नियम ठीक एक बार मौजूद है। नियमों का टेस्ट करने का मतलब है विजेट चलाना और स्टेट जाँचना, बिना किसी रेंडरिंग के।

## कब उपयोग करें

- ऑब्जेक्ट का एक सेट सुपरिभाषित लेकिन जटिल तरीकों से संवाद करता है, और रेफ़रेंस का परिणामी जाल समझना कठिन है। परस्पर निर्भर नियंत्रणों वाले फ़ॉर्म, डायलॉग और डैशबोर्ड पारंपरिक मामला हैं।
- आप उन कंपोनेंट का पुनः उपयोग करना चाहते हैं जिन्हें फ़िलहाल उनके पड़ोसियों से अलग नहीं किया जा सकता।
- कई क्लासों में फैला व्यवहार हर एक को सबक्लास किए बिना अनुकूलन योग्य होना चाहिए; इसके बजाय आप मीडिएटर बदल देते हैं।
- कई सेवाओं या मॉड्यूल को एक बहु-चरणीय वर्कफ़्लो के ज़रिए समन्वित करना है, और आप चाहते हैं कि वह वर्कफ़्लो एक जगह परिभाषित हो (सर्विस-स्तर का संस्करण [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/) या एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) है)।
- कंपोनेंट हर दूसरे कंपोनेंट को संपादित किए बिना जोड़े या हटाए जाने चाहिए।

## कब उपयोग न करें

- दो या तीन ऑब्जेक्ट सरल ढंग से अंतःक्रिया करते हैं। एक सीधी कॉल या एक कॉलबैक एक अतिरिक्त समन्वयकारी क्लास से समझना आसान है।
- पब्लिशर को यह जानने की ज़रूरत नहीं कि कौन और कैसे प्रतिक्रिया देता है। एक सादा [ऑब्ज़र्वर](../ऑब्ज़र्वर/) या इवेंट बस प्रतिभागियों को उस मीडिएटर से अधिक स्वतंत्र रखता है जो सबको जानता है।
- आप बस किसी ऐसे सबसिस्टम के लिए एक सरल प्रवेश बिंदु चाहते हैं जिसके हिस्सों को आपस में समन्वय की ज़रूरत नहीं। वह एक [फ़साड](../फ़साड/) है, जहाँ संचार एक दिशा में बहता है और सबसिस्टम नहीं जानता कि फ़साड मौजूद है।
- मीडिएटर उस डोमेन लॉजिक को सोख लेगा जो सहकर्मियों का है। अगर समन्वयक क़ीमतों की गणना और पतों का सत्यापन करने लगे, तो वह एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) बनता जा रहा है।
- भाग लेने वाले कंपोनेंट के मालिक अलग-अलग टीमें हैं और वे उन्हें अलग से डिप्लॉय करती हैं। एक केंद्रीय समन्वयक एक साझा अड़चन बन जाता है; इसके बजाय इवेंट के साथ [कोरियोग्राफ़ी](../कोरियोग्राफ़ी/) पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सहकर्मी एक-दूसरे से अलग होते हैं और पुनः उपयोग किए जा सकते हैं | मीडिएटर जटिलता को केंद्रित करता है और एक मोनोलिथ बन सकता है |
| अंतःक्रिया के नियम एक जगह रहते हैं जिसे आप पढ़, टेस्ट और बदल सकते हैं | हर नई अंतःक्रिया उसी क्लास को छूती है, जिससे मर्ज टकराव हो सकते हैं |
| कई-से-कई संबंध एक-से-कई बन जाते हैं, जिनके बारे में तर्क करना आसान है | इनडायरेक्शन: क्लिक के बाद क्या होता है यह जानने के लिए मीडिएटर पढ़ना पड़ता है |
| मीडिएटर बदलने से सहकर्मियों को छुए बिना व्यवहार बदलता है | मीडिएटर हर उस सहकर्मी से कसकर जुड़ा है जिसका वह समन्वय करता है |
| सहयोग के लॉजिक को अलग से टेस्ट करना सरल बनाता है | अगर मीडिएटर की प्रतिक्रियाएँ नई सूचनाएँ ट्रिगर करें तो इवेंट लूप संभव हैं |

केंद्रीय तनाव वितरित और केंद्रीकृत नियंत्रण के बीच है। अंतःक्रिया के लॉजिक को प्रतिभागियों में फैलाना हर एक को लिखने में सरल रखता है लेकिन पूरे को देखना असंभव बना देता है। उसे एक मीडिएटर में केंद्रीकृत करना पूरे को दृश्य बनाता है लेकिन सारी जटिलता एक जगह रख देता है। एक मीडिएटर तब सार्थक है जब अंतःक्रियाएँ ही कठिन हिस्सा हों; उसे केवल समन्वय तक सीमित रखें, और असली डोमेन लॉजिक को सहकर्मियों या अलग सेवाओं में नीचे धकेलें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **मीडिएटर को समन्वय तक सीमित रखें।** इसे तय करना चाहिए कि कौन और किस क्रम में प्रतिक्रिया देगा, बिज़नेस परिणामों की गणना नहीं करनी चाहिए। सत्यापन और गणना को डोमेन ऑब्जेक्ट या फ़ंक्शन को सौंपें।
- **री-एंट्रेंसी से बचाव करें।** अगर मीडिएटर कोई वैल्यू सेट करता है जिससे कोई सहकर्मी एक और इवेंट भेजता है, तो लूप हो सकता है। प्रोग्रामेटिक अपडेट को सूचनाएँ छोड़ने दें (जैसा ऊपर `setOptions` करता है) या एक “updating” फ़्लैग ट्रैक करें।
- **व्युत्पन्न स्टेट की पुनर्गणना को प्राथमिकता दें।** एक अकेला `refresh()` जो मौजूदा वैल्यू से हर सक्षम फ़्लैग की पुनर्गणना करता है, हर इवेंट के लिए क्रमिक अपडेट की तुलना में सही करना आसान है।
- **जब केवल एक हो तो एब्स्ट्रैक्ट मीडिएटर छोड़ दें।** GoF पुस्तक नोट करती है कि अगर सहकर्मी कभी केवल एक कंक्रीट मीडिएटर के साथ काम करते हैं तो इंटरफ़ेस अनावश्यक है। TypeScript में, एक छोटा इंटरफ़ेस सस्ता है और टेस्टिंग में मदद करता है, इसलिए उसे रखना आमतौर पर सार्थक है।
- **बड़े मीडिएटर को सरोकार के अनुसार बाँटें।** अगर एक मीडिएटर पता, पेमेंट और शिपिंग सेक्शन का समन्वय करता है, तो हर सेक्शन को उसका अपना मीडिएटर दें और एक पैरेंट को सेक्शन का समन्वय करने दें।
- **UI फ़्रेमवर्क में, मीडिएटर अक्सर पैरेंट कंपोनेंट, एक प्रेज़ेंटर या एक व्यू मॉडल होता है।** [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/) और [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/) समन्वय लॉजिक को ठीक उसी भूमिका में रखते हैं।
- **“mediator” लाइब्रेरी के बारे में सटीक रहें।** .NET के MediatR जैसे इन-प्रोसेस रिक्वेस्ट डिस्पैचर एक रिक्वेस्ट ऑब्जेक्ट को एक हैंडलर तक भेजते हैं, जो भेजने वालों को हैंडलर से अलग करता है लेकिन सहकर्मियों के किसी समूह का समन्वय नहीं करता। वे GoF मीडिएटर से अधिक [कमांड](../कमांड/) डिस्पैच से मिलते हैं।
- **सर्विस स्तर पर, मीडिएटर इन्फ्रास्ट्रक्चर बन जाता है।** एक [मैसेज ब्रोकर](../मैसेज-ब्रोकर/) हर संदेश को एक हब से होकर भेजकर भेजने वालों को प्राप्तकर्ताओं से अलग करता है, और एक ऑर्केस्ट्रेटर सेवाओं में एक वर्कफ़्लो का समन्वय करता है। दोनों को केंद्रीय अड़चन का वही जोखिम विरासत में मिलता है।

## ज्ञात उपयोग

- Java Swing का `ButtonGroup` रेडियो बटन के एक सेट का समन्वय करता है ताकि एक को चुनने पर दूसरे अचयनित हो जाएँ, बटन के एक-दूसरे को जाने बिना।
- Design Patterns पुस्तक ET++ और THINK C क्लास लाइब्रेरी में डायलॉग “directors” का वर्णन करती है, जो एक डायलॉग बॉक्स में विजेट का समन्वय करते हैं।
- एयर ट्रैफ़िक कंट्रोल मानक वास्तविक-दुनिया का उदाहरण है: विमान टावर से बात करते हैं, एक-दूसरे से नहीं, और टावर टेकऑफ़ और लैंडिंग का क्रम तय करता है।
- RabbitMQ जैसे मैसेज ब्रोकर प्रोड्यूसर और कंज़्यूमर के बीच एक हब का काम करते हैं, जो *Enterprise Integration Patterns* में वर्णित इंटीग्रेशन-स्तर का रूप है।
- AWS Step Functions और Temporal जैसे वर्कफ़्लो ऑर्केस्ट्रेटर एक केंद्रीय परिभाषा से सेवाओं के बीच कॉल का समन्वय करते हैं।

## संबंधित पैटर्न

- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): अज्ञात सब्सक्राइबर तक सूचनाएँ पहुँचाता है; मीडिएटर अपने सहकर्मियों को जानता है और उन्हें निर्देशित करता है। सहकर्मी अक्सर ऑब्ज़र्वर-शैली के इवेंट से मीडिएटर को सूचित करते हैं।
- [फ़साड](../फ़साड/): एक दिशा में किसी सबसिस्टम तक पहुँच को सरल बनाता है; एक मीडिएटर साथियों के बीच दो-तरफ़ा सहयोग का समन्वय करता है।
- [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/): सेवाओं पर लागू मीडिएटर, जिसमें एक केंद्रीय समन्वयक एक वर्कफ़्लो को निर्देशित करता है।
- [मैसेज ब्रोकर](../मैसेज-ब्रोकर/): एक इन्फ्रास्ट्रक्चर मीडिएटर जो अलग-अलग एप्लिकेशन के बीच संदेश भेजता है।
- [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/): बहु-चरणीय संदेश प्रवाह के लिए एक स्टेटफ़ुल मीडिएटर।
- [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/): प्रेज़ेंटर व्यू विजेट और मॉडल के बीच मध्यस्थता करता है।
- [कमांड](../कमांड/): सहकर्मी मीडिएटर को कमांड ऑब्जेक्ट भेज सकते हैं, और इन-प्रोसेस “mediator” लाइब्रेरी मूलतः कमांड डिस्पैचर हैं।
- [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): वह जो एक मीडिएटर बन जाता है जब वह समन्वय के साथ-साथ डोमेन लॉजिक भी जमा कर लेता है।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Mediator की मूल कैटलॉग प्रविष्टि, फ़ॉन्ट डायलॉग उदाहरण के साथ।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। बचे हुए पैटर्न वाले परिशिष्ट में Mediator को कवर करती है।
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। “Message Broker” और “Process Manager” देखें। <https://www.enterpriseintegrationpatterns.com/>
- Martin Fowler, “GUI Architectures”, 2006। बताता है कि फ़ॉर्म, कंट्रोलर और प्रेज़ेंटर विजेट का समन्वय कैसे करते हैं। <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, “Presentation Model”, 2004। <https://martinfowler.com/eaaDev/PresentationModel.html>
- Jimmy Bogard, MediatR, .NET के लिए एक इन-प्रोसेस मीडिएटर लाइब्रेरी। <https://github.com/jbogard/MediatR>
- Refactoring.Guru, “Mediator”। <https://refactoring.guru/design-patterns/mediator>
- Wikipedia, “Mediator pattern”। <https://en.wikipedia.org/wiki/Mediator_pattern>
