---
title: मॉडल-व्यू-व्यूमॉडल
slug: मॉडल-व्यू-व्यूमॉडल
category: user-interface
kind: pattern
summary: एक screen की state और व्यवहार को एक view model में रखें जो view के बारे में कुछ नहीं जानता, और एक data-binding तंत्र को view और view model को sync में रखने दें।
aliases:
  - मॉडल-व्यू-व्यूमॉडल
  - एमवीवीएम
  - मॉडल-व्यू-बाइंडर
  - Model-View-ViewModel
  - MVVM
  - Model-View-Binder
tags:
  - user-interface
  - data-binding
  - presentation
  - testability
related:
  - प्रेज़ेंटेशन-मॉडल
  - मॉडल-व्यू-प्रेज़ेंटर
  - मॉडल-व्यू-कंट्रोलर
  - मॉडल-व्यू-अपडेट
  - ऑब्ज़र्वर
  - कमांड
  - सिग्नल
---
# मॉडल-व्यू-व्यूमॉडल

## सारांश

Model-View-ViewModel (MVVM) हर screen को एक view model देता है: एक सामान्य object जो screen की state को observable properties के रूप में और इसकी actions को commands के रूप में उजागर करता है। view उन properties और commands के लिए bindings घोषित करता है, और एक [data binding](https://en.wikipedia.org/wiki/Data_binding) तंत्र दोनों पक्षों को sync में रखता है। view model कभी view का संदर्भ नहीं लेता, इसलिए इसे परखना आसान है, और view में लगभग कोई कोड नहीं होता।

## अन्य नाम

एमवीवीएम (MVVM)। कुछ लेखक मॉडल-व्यू-बाइंडर (Model-View-Binder, MVB) उपयोग करते हैं, जो इस पर ज़ोर देता है कि binder वह हिस्सा है जो पैटर्न को काम कराता है। MVVM binding engine वाले platforms के लिए Martin Fowler के [प्रेज़ेंटेशन मॉडल](../प्रेज़ेंटेशन-मॉडल/) का एक विशेषीकरण है।

## उद्देश्य

एक screen और इसके तर्क के बीच हाथ से लिखा synchronization कोड हटाएँ। designers को view का markup के रूप में स्वामित्व दें, developers को व्यवहार का एक परखने योग्य class के रूप में स्वामित्व दें, और एक framework-स्तरीय binder को उन्हें जोड़ने दें।

## समस्या

आप एक checkout भुगतान form बना रहे हैं। इसमें cardholder नाम, card संख्या, expiry, और राशि के fields हैं। card संख्या field स्वयं को चार के समूहों में स्वरूपित करता है। उपयोगकर्ता के इसे छोड़ने के बाद हर field अपनी त्रुटि दिखाता है। Pay बटन केवल तब सक्षम होता है जब हर field वैध हो और कोई भुगतान प्रगति में न हो। भुगतान के दौरान, एक spinner दिखता है और fields केवल-पढ़ने योग्य बन जाते हैं। सफलता के बाद, एक रसीद संख्या दिखती है।

[मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/) के साथ, आप एक दर्जन methods (`setCardNumberText`, `setCardNumberError`, `setPayEnabled`, `setFieldsReadOnly`, इत्यादि) वाला एक view interface लिखेंगे, और presenter उन्हें ठीक सही क्षणों पर बुलाएगा। एक शाखा में एक कॉल चूकें और Pay बटन हमेशा के लिए अक्षम रहता है। अधिकांश कोड plumbing है जो मानों को एक जगह से दूसरी जगह और वापस कॉपी करता है।

आप जो चाहते हैं वह है संबंध को एक बार वर्णित करना (“Pay बटन सक्षम है जब `canPay` सत्य है”) और platform को इसे सत्य रखने देना। data binding यही देता है, और MVVM वह पैटर्न है जो binding को एक अच्छी तरह आकार का लक्ष्य देता है।

## संदर्भ और प्रभावी कारक

- **synchronization कोड उबाऊ और bug-भरा है।** हर बदलाव पर widgets और objects के बीच मान कॉपी करना वहीं है जहाँ से “label अद्यतन नहीं हुआ” bugs आते हैं।
- **प्रस्तुति तर्क को फिर भी tests चाहिए।** सत्यापन संदेश, सक्षमता, और प्रगति-में states एक चलते उपयोगकर्ता interface के बिना परखने योग्य होने चाहिए।
- **designers और developers अलग उपकरण चाहते हैं।** markup-आधारित views (XAML, HTML templates) designers को व्यवहार कोड छुए बिना काम करने देते हैं।
- **binding अंतर्निहित है।** binding expressions में रहने वाला व्यवहार एक स्पष्ट method कॉल से ट्रेस और debug करना कठिन है।
- **granularity मायने रखती है।** बहुत अधिक सूक्ष्म observable properties एक view model को शोरपूर्ण बनाती हैं; बहुत कम view को स्वयं चीज़ों की गणना के लिए बाध्य करती हैं।

## समाधान

view और model के बीच एक view model लाएँ, और इसे एक ऐसा आकार दें जिसे एक binder उपभोग कर सके।

प्रतिभागी हैं:

- **Model**: domain objects और सर्विसें, जैसे एक payment gateway client और card सत्यापन नियम।
- **View model**: view का एक अमूर्तन। यह state को observable properties (`cardNumber`, `cardNumberError`, `isPaying`) के रूप में, व्युत्पन्न state को computed properties (`canPay`) के रूप में, और actions को commands (`pay`) के रूप में उजागर करता है जो जानते हैं कि क्या वे वर्तमान में execute हो सकते हैं। यह model बुलाता है और अपनी properties अद्यतन करता है। यह view या किसी widget प्रकार का कोई संदर्भ नहीं रखता।
- **View**: markup या पतला कोड जो bindings घोषित करता है: “यह text box `cardNumber` से two-way bound है”, “यह बटन `pay` चलाता है और सक्षम है जब `pay.canExecute`”।
- **Binder**: framework तंत्र जो property-बदलाव सूचनाओं को subscribe करता है, widgets अद्यतन करता है, और उपयोगकर्ता इनपुट को वापस view model में लिखता है। WPF में यह `INotifyPropertyChanged` द्वारा संचालित binding engine है; web libraries में यह आमतौर पर [ऑब्ज़र्वर](../ऑब्ज़र्वर/) या [सिग्नल](../सिग्नल/) पर बना है।

ज्ञान की दिशा मुख्य है। MVP में, presenter एक interface के ज़रिए view को जानता है और इसे धकेलता है। MVVM में, view model view के बारे में कुछ नहीं जानता; view bindings के ज़रिए state खींचता है। यही कारण है कि एक view model कई views चला सकता है, और tests को बिल्कुल fake view क्यों नहीं चाहिए: वे view model की properties सीधे पढ़ते हैं।

John Gossman, Microsoft की Windows Presentation Foundation (WPF) टीम के एक architect, ने 2005 में यह नाम प्रस्तुत किया, इसे WPF के अनुरूप Presentation Model के एक रूपांतर के रूप में वर्णित करते हुए।

## संरचना

```mermaid
flowchart LR
    View -- two-way bindings --> Binder
    Binder -- reads properties, runs commands --> ViewModel
    ViewModel -- property changed --> Binder
    Binder -- updates widgets --> View
    ViewModel -- calls --> Model
    Model -- results --> ViewModel
```

view कभी कोड में सीधे view model को नहीं बुलाता; यह bindings घोषित करता है, और binder काम करता है। जब उपयोगकर्ता टाइप करता है, binder एक view model property में लिखता है। view model व्युत्पन्न properties की फिर से गणना करता है और बदलाव सूचनाएँ उठाता है। binder उन्हें सुनता है और हर bound widget को ताज़ा करता है। जब उपयोगकर्ता Pay दबाता है, binder `pay` command invoke करता है, जो model बुलाता है और भुगतान के आगे बढ़ने के साथ properties अद्यतन करता है।

## उदाहरण

WPF और .NET MAUI जैसे platforms एक binder के साथ आते हैं। इस उदाहरण को framework-मुक्त रखने के लिए, यहाँ TypeScript में एक न्यूनतम observable और binder है, लगभग वह जो एक छोटी library आपको देगी।

```typescript
type Listener = () => void;

export class Observable<T> {
  private readonly listeners = new Set<Listener>();
  constructor(private current: T) {}
  get value(): T { return this.current; }
  set value(next: T) {
    if (Object.is(next, this.current)) return;
    this.current = next;
    for (const listener of this.listeners) listener();
  }
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export class Computed<T> {
  private readonly listeners = new Set<Listener>();
  constructor(private readonly compute: () => T, sources: Array<Observable<unknown>>) {
    for (const source of sources) source.subscribe(() => this.listeners.forEach((l) => l()));
  }
  get value(): T { return this.compute(); }
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export class AsyncCommand {
  constructor(private readonly run: () => Promise<void>, readonly canExecute: Computed<boolean>) {}
  async execute(): Promise<void> {
    if (this.canExecute.value) await this.run();
  }
}
```

view model screen व्यवहार का हर टुकड़ा रखता है। ध्यान दें कि यह DOM से कुछ भी import नहीं करता।

```typescript
export interface PaymentGateway {
  charge(request: { cardholder: string; cardNumber: string; expiry: string; amountCents: number }): Promise<{ receipt: string }>;
}

const digitsOnly = (s: string) => s.replace(/\D/g, "");

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return digits.length >= 13 && sum % 10 === 0;
}

export class PaymentViewModel {
  readonly cardholder = new Observable("");
  readonly cardNumber = new Observable("");
  readonly expiry = new Observable("");
  readonly isPaying = new Observable(false);
  readonly receipt = new Observable<string | null>(null);
  readonly failure = new Observable<string | null>(null);

  readonly cardNumberError = new Computed(() => {
    const digits = digitsOnly(this.cardNumber.value);
    return digits.length === 0 || luhnValid(digits) ? null : "That card number does not look right.";
  }, [this.cardNumber]);

  readonly expiryError = new Computed(() => {
    const match = /^(\d{2})\/(\d{2})$/.exec(this.expiry.value);
    if (this.expiry.value === "") return null;
    if (!match) return "Use MM/YY.";
    const expiresAt = new Date(2000 + Number(match[2]), Number(match[1]));
    return expiresAt > new Date() ? null : "This card has expired.";
  }, [this.expiry]);

  readonly canPay = new Computed(
    () =>
      !this.isPaying.value &&
      this.receipt.value === null &&
      this.cardholder.value.trim() !== "" &&
      digitsOnly(this.cardNumber.value) !== "" &&
      this.expiry.value !== "" &&
      this.cardNumberError.value === null &&
      this.expiryError.value === null,
    [this.isPaying, this.receipt, this.cardholder, this.cardNumber, this.expiry],
  );

  readonly pay = new AsyncCommand(() => this.submit(), this.canPay);

  constructor(private readonly gateway: PaymentGateway, readonly amountCents: number) {}

  formatCardNumber(): void {
    this.cardNumber.value = digitsOnly(this.cardNumber.value).replace(/(\d{4})(?=\d)/g, "$1 ");
  }

  private async submit(): Promise<void> {
    this.isPaying.value = true;
    this.failure.value = null;
    try {
      const { receipt } = await this.gateway.charge({
        cardholder: this.cardholder.value.trim(),
        cardNumber: digitsOnly(this.cardNumber.value),
        expiry: this.expiry.value,
        amountCents: this.amountCents,
      });
      this.receipt.value = receipt;
    } catch {
      this.failure.value = "The payment was declined. No money was taken.";
    } finally {
      this.isPaying.value = false;
    }
  }
}
```

view एक-पंक्ति bindings का एक समूह है। WPF या MAUI में ये XAML attributes होंगे; यहाँ वे छोटी helper कॉलें हैं।

```typescript
type Readable<T> = { readonly value: T; subscribe(listener: () => void): () => void };

function bindText(el: HTMLElement, source: Readable<string | null>): void {
  const update = () => { el.textContent = source.value ?? ""; };
  source.subscribe(update);
  update();
}

function bindValue(input: HTMLInputElement, source: Observable<string>, onBlur?: () => void): void {
  source.subscribe(() => { if (input.value !== source.value) input.value = source.value; });
  input.addEventListener("input", () => { source.value = input.value; });
  if (onBlur) input.addEventListener("blur", onBlur);
  input.value = source.value;
}

function bindCommand(button: HTMLButtonElement, command: AsyncCommand): void {
  const update = () => { button.disabled = !command.canExecute.value; };
  command.canExecute.subscribe(update);
  button.addEventListener("click", () => void command.execute());
  update();
}

declare const gateway: PaymentGateway;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const vm = new PaymentViewModel(gateway, 4_999);

bindValue($<HTMLInputElement>("#cardholder"), vm.cardholder);
bindValue($<HTMLInputElement>("#card-number"), vm.cardNumber, () => vm.formatCardNumber());
bindValue($<HTMLInputElement>("#expiry"), vm.expiry);
bindText($("#card-number-error"), vm.cardNumberError);
bindText($("#expiry-error"), vm.expiryError);
bindText($("#receipt"), vm.receipt);
bindText($("#failure"), vm.failure);
bindCommand($<HTMLButtonElement>("#pay"), vm.pay);
```

testing को बिल्कुल view नहीं चाहिए: properties सेट करें, command चलाएँ, properties पढ़ें।

```typescript
const testVm = new PaymentViewModel({ charge: async () => ({ receipt: "R-1001" }) }, 1_500);
testVm.cardholder.value = "Ada Lovelace";
testVm.cardNumber.value = "4242 4242 4242 4242";
testVm.expiry.value = "12/39";
console.assert(testVm.canPay.value === true);
await testVm.pay.execute();
console.assert(testVm.receipt.value === "R-1001" && testVm.canPay.value === false);
```

## कब उपयोग करें

- आपके मंच में एक प्रथम-श्रेणी बाइंडिंग इंजन है: डब्ल्यूपीएफ़, डॉटनेट माउई, अवालोनिया, एंड्रॉइड व्यूमॉडल के साथ जेटपैक कंपोज़, नॉकआउट, या एक सिग्नल-आधारित वेब लाइब्रेरी।
- screens में समृद्ध, परस्पर-निर्भर state (सत्यापन, सक्षमता, प्रगति) है जिसे वरना बहुत सारे manual synchronization की ज़रूरत होगी।
- आप चाहते हैं कि प्रस्तुति तर्क बिना किसी fake view के तेज़ tests से कवर हो।
- designers views को markup में अनुरक्षित करते हैं और उन्हें व्यवहार कोड संपादित करने की ज़रूरत नहीं होनी चाहिए।
- एक view model को कई views चलाने चाहिए, जैसे एक ही screen का एक phone और एक tablet layout।

## कब उपयोग न करें

- आपके platform में कोई binding engine नहीं। एक screen के लिए अपना binder लिखना [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/) से अधिक काम है।
- आपका उपयोगकर्ता interface framework अपरिवर्तनीय state से फिर से render करता है (Elm, एक reducer के साथ React)। [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/) परिवर्तनशील observable properties से बेहतर उस मॉडल में फिट होता है।
- screen सरल और केवल-पढ़ने वाली है; एक सादे object से rendered एक template पर्याप्त है।
- performance महत्वपूर्ण है और binding engine का overhead (reflection, कई सूक्ष्म subscriptions) profiles में दिखता है, उदाहरण के लिए बहुत बड़े grids में।
- आपकी टीम bindings debug नहीं कर सकती। चुप binding विफलताएँ (एक ग़लत वर्तनी वाला property path जो कुछ नहीं से bind होता है) कुछ platforms पर एक वास्तविक लागत हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कम या कोई synchronization कोड नहीं | binding व्यवहार अंतर्निहित और debug करने में कठिन है |
| view model किसी भी view के बिना परखने योग्य है | एक binding engine या library चाहिए |
| view model view को नहीं जानता, इसलिए यह कई की सेवा कर सकता है | जटिल screens के लिए view models “god objects” में फूल सकते हैं |
| designers और developers अलग files पर काम करते हैं | सूक्ष्म observables की memory और performance लागत हो सकती है |
| commands “क्या मैं अभी यह कर सकता हूँ?” तर्क को केंद्रीकृत करते हैं | संरक्षित न होने पर two-way binding अद्यतन loops बना सकती है |

केंद्रीय तनाव स्पष्ट बनाम अंतर्निहित प्रवाह है। binding ठीक “इस मान को वहाँ कॉपी करें” कदम छिपाकर boilerplate हटाती है, और जब कुछ ग़लत होता है तो छिपे कदमों के बारे में तर्क करना कठिन है। view models को छोटा और केंद्रित रखें, binding expressions को तुच्छ रखें (markup में कोई तर्क नहीं), और हर निर्णय को एक view model property में रखें जिसे आप परख सकें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **view model में कोई view प्रकार नहीं।** अगर एक view model एक widget, एक रंग, या एक navigation controller import करता है, तो यह परखने योग्य नहीं रहा। एक boolean `isOverdue` उजागर करें और view को रंग चुनने दें।
- **प्रदर्शन के लिए तैयार मान उजागर करें।** स्वरूपित strings और booleans साफ़ bind होते हैं; कच्चे domain objects स्वरूपण तर्क को view में या converters में धकेलते हैं।
- **two-way bindings को संरक्षित करें।** केवल तब सूचित करें जब मान वास्तव में बदले (ऊपर की `Object.is` जाँच), वरना इनपुट को फिर से लिखने वाला एक formatter हमेशा के लिए loop कर सकता है।
- **commands अपनी सक्षमता साथ रखते हैं।** एक `canExecute` जाँच वाला command “क्या बटन सक्षम है” को view में बिखरे होने के बजाय एक जगह रखता है।
- **जीवनकाल मायने रखता है।** view से एक दीर्घजीवी view model तक के subscriptions का निपटान होना चाहिए, वरना view रिसता है। Android का ViewModel मुख्य रूप से configuration बदलावों से बचने के लिए मौजूद है जबकि views आते-जाते हैं।
- **view models की रचना करें।** 60 properties वाली एक class के बजाय एक बड़ी screen को child view models (प्रति panel एक) में बाँटें।
- **platform toolkit उपयोग करें।** .NET पर, CommunityToolkit.Mvvm package property-बदलाव और command boilerplate उत्पन्न करता है; web पर, signals libraries binder की भूमिका निभाती हैं।

## ज्ञात उपयोग

- विंडोज़ प्रेज़ेंटेशन फ़ाउंडेशन (WPF), Silverlight, और .NET MAUI, जहाँ MVVM अनुशंसित पैटर्न है, `INotifyPropertyChanged`, `ICommand`, और XAML bindings द्वारा समर्थित।
- माइक्रोसॉफ़्ट की Prism library और .NET के लिए CommunityToolkit.Mvvm package।
- नॉकआउट.जेएस, HTML में observables और घोषणात्मक bindings के इर्द-गिर्द बना।
- एंड्रॉइड Jetpack की `ViewModel` class, LiveData, Kotlin flows, या Jetpack Compose के साथ उपयोग की जाती है।
- व्यू.जेएस, जिसके दस्तावेज़ीकरण ने उल्लेख किया कि इसका डिज़ाइन आंशिक रूप से MVVM से प्रेरित था।

## संबंधित पैटर्न

- [प्रेज़ेंटेशन मॉडल](../प्रेज़ेंटेशन-मॉडल/): वह सामान्य पैटर्न जिसे MVVM विशेषीकृत करता है; MVVM एक binding engine की धारणा जोड़ता है।
- [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/): presenter एक view interface को धकेलता है; view model से bindings द्वारा खींचा जाता है और यह कभी view नहीं देखता।
- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): वह पूर्वज जिसमें views सीधे model का अवलोकन करते हैं।
- [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/): परिवर्तनशील observable properties को अपरिवर्तनीय state और संदेशों से बदलता है।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): अधिकांश binders के नीचे का बदलाव-सूचना तंत्र।
- [सिग्नल](../सिग्नल/): एक आधुनिक सूक्ष्म reactivity primitive जो अक्सर web पर view models बनाने के लिए उपयोग होता है।
- [कमांड](../कमांड/): view model actions का आकार, “can execute” जाँच सहित।

## संदर्भ और आगे पढ़ने के लिए

- John Gossman, “Introduction to Model/View/ViewModel pattern for building WPF apps”, Microsoft blog, 2005। <https://learn.microsoft.com/en-us/archive/blogs/johngossman/introduction-to-modelviewviewmodel-pattern-for-building-wpf-apps>
- Josh Smith, “WPF Apps With The Model-View-ViewModel Design Pattern”, *MSDN Magazine*, फ़रवरी 2009। <https://learn.microsoft.com/en-us/archive/msdn-magazine/2009/february/patterns-wpf-apps-with-the-model-view-viewmodel-design-pattern>
- Martin Fowler, “Presentation Model”, martinfowler.com, 2004। <https://martinfowler.com/eaaDev/PresentationModel.html>
- Microsoft, “Model-View-ViewModel”, *Enterprise Application Patterns Using .NET MAUI* में, Microsoft Learn। <https://learn.microsoft.com/en-us/dotnet/architecture/maui/mvvm>
- Microsoft, “Introduction to the MVVM Toolkit”, .NET Community Toolkit दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/>
- Android Developers, “ViewModel overview”। <https://developer.android.com/topic/libraries/architecture/viewmodel>
- Knockout.js दस्तावेज़ीकरण, “Observables”। <https://knockoutjs.com/documentation/observables.html>
- Wikipedia, “Model–view–viewmodel”। <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93viewmodel>
