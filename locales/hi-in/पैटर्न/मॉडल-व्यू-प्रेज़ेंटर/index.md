---
title: मॉडल-व्यू-प्रेज़ेंटर
slug: मॉडल-व्यू-प्रेज़ेंटर
category: user-interface
kind: pattern
summary: प्रस्तुति तर्क को view से बाहर एक presenter में ले जाएँ जो view events पर प्रतिक्रिया करता है, model के साथ काम करता है, और एक interface के ज़रिए view को बताता है कि क्या दिखाना है।
aliases:
  - मॉडल-व्यू-प्रेज़ेंटर
  - एमवीपी
  - Model-View-Presenter
  - MVP
tags:
  - user-interface
  - presentation
  - testability
  - separation-of-concerns
related:
  - मॉडल-व्यू-कंट्रोलर
  - पैसिव-व्यू
  - प्रेज़ेंटेशन-मॉडल
  - मॉडल-व्यू-व्यूमॉडल
  - हम्बल-ऑब्जेक्ट
  - ऑब्ज़र्वर
  - टेस्ट-डबल
---
# मॉडल-व्यू-प्रेज़ेंटर

## सारांश

Model-View-Presenter (MVP) एक screen को domain डेटा और नियमों वाले एक model, widgets के स्वामी एक view, और प्रस्तुति तर्क रखने वाले एक presenter में बाँटता है। view उपयोगकर्ता events को presenter को अग्रेषित करता है; presenter model से बात करता है और फिर view को बताता है कि क्या प्रदर्शित करना है, एक ऐसे interface के ज़रिए जिसे view लागू करता है। क्योंकि presenter केवल उस interface को जानता है, आप लगभग सारा screen व्यवहार एक fake view के साथ परख सकते हैं।

## अन्य नाम

एमवीपी (MVP)। Martin Fowler ने 2006 में पैटर्न को दो नामित रूपांतरों में बाँटा: [पैसिव व्यू](../पैसिव-व्यू/), जहाँ view में कोई तर्क नहीं होता, और Supervising Controller, जहाँ view सरल data binding संभालता है और presenter बाक़ी सब कुछ।

## उद्देश्य

एक screen के व्यवहार (जब उपयोगकर्ता click करता है तो क्या होता है, क्या सक्षम होता है, कौन सी त्रुटि कहाँ दिखती है) को परखने योग्य और toolkit-स्वतंत्र बनाएँ, इसे widget कोड से बाहर एक सामान्य object में ले जाकर जो एक संकीर्ण interface के ज़रिए view को चलाता है।

## समस्या

एक back-office application में एक order search screen पर विचार करें। उपयोगकर्ता एक ग्राहक email या एक order संख्या टाइप करता है, एक status filter चुनता है, और Search दबाता है। search चलने के दौरान, बटन अक्षम होता है और एक spinner दिखता है। परिणाम स्वरूपित योगों के साथ एक grid में दिखते हैं; एक ख़ाली परिणाम “No orders match” दिखाता है; एक network विफलता एक retry संदेश दिखाती है। अगर उपयोगकर्ता एक विकृत order संख्या टाइप करता है, तो screen server बुलाए बिना एक inline सत्यापन त्रुटि दिखाती है।

पहले कार्यान्वयन में, वह सब GUI designer द्वारा उत्पन्न form class में रहता है। search बटन का click handler 80 पंक्तियों लंबा है। “एक विकृत order संख्या एक सत्यापन त्रुटि दिखाती है और कभी server नहीं बुलाती” परखने के लिए, आपको वास्तविक form instantiate करना होगा, जिसे एक वास्तविक windowing वातावरण चाहिए, फिर एक click का अनुकरण करना होगा। tests धीमे, flaky, और कम हैं। जब टीम बाद में उसी screen का एक web संस्करण बनाती है, तो वे हर नियम फिर से लिखते हैं क्योंकि इसमें से कुछ भी widgets से अलग नहीं।

[मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/) इसे पूरी तरह हल नहीं करता। यह domain नियमों को model में ले जाता है, लेकिन इस उदाहरण में तर्क domain तर्क नहीं; “search के दौरान बटन अक्षम करें” प्रस्तुति तर्क है। classic MVC में वह तर्क view में रहता है, जहाँ इसे परखना कठिन रहता है। आधुनिक toolkits निम्न-स्तरीय इनपुट भी स्वयं संभालते हैं, इसलिए कच्चे mouse events के लिए एक अलग controller के पास करने को कम बचता है।

## संदर्भ और प्रभावी कारक

- **प्रस्तुति तर्क वास्तविक तर्क है।** कॉलों को सक्षम, अक्षम, स्वरूपित, सत्यापित, और क्रमबद्ध करने में bugs होते हैं और वे tests के पात्र हैं।
- **widgets परखना महँगा है।** जिस चीज़ को एक live window, browser, या device चाहिए वह धीमी है, और कई test runners इसे बिल्कुल होस्ट नहीं कर सकते।
- **toolkits बदलते हैं।** एक ही screen को अपने जीवनकाल में एक desktop, web, या mobile front end चाहिए हो सकता है।
- **view को फिर भी native महसूस होना चाहिए।** आप प्रतिक्रियाशीलता को चोट पहुँचाए बिना हर keystroke को एक दूरस्थ अमूर्तता से नहीं धकेल सकते।
- **परोक्षता की एक लागत है।** हर screen एक interface और एक दूसरी class पाती है, और छोटी screens शायद ही कभी इसकी भरपाई करती हैं।

## समाधान

हर screen (या एक screen के महत्वपूर्ण हिस्से) के लिए एक presenter लाएँ और view को एक interface दें जो screen के शब्दों में बोलता है, widget शब्दों में नहीं।

प्रतिभागी हैं:

- **Model**: domain objects और सर्विसें, जैसे एक order search सर्विस। यह screen के बारे में कुछ नहीं जानता।
- **View**: toolkit-विशिष्ट class जो widgets का स्वामी है। यह एक view interface (`showOrders`, `setSearching`, `showValidationError`) लागू करता है और, जब उपयोगकर्ता कुछ करता है, एक presenter method (`search`) बुलाता है। यह कोई निर्णय नहीं लेता।
- **View interface**: presenter और view के बीच अनुबंध। यही presenter को परखने योग्य बनाता है, क्योंकि tests इसे एक fake से लागू करते हैं। यह screen पर लागू [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/) है।
- **Presenter**: view से इरादे प्राप्त करता है, इनपुट सत्यापित करता है, model बुलाता है, तय करता है कि क्या दिखाना है, और interface के ज़रिए परिणाम view को धकेलता है। यह कोई widget संदर्भ नहीं रखता।

प्रवाह presenter के ज़रिए एक loop है: view event, presenter निर्णय, model कॉल, presenter निर्णय, view अद्यतन। इसकी MVC से तुलना करें, जहाँ model views को सीधे सूचित करता है। MVP में presenter आमतौर पर उनके बीच खड़ा होता है, हालाँकि Supervising Controller रूपांतर में view अभी भी सरल fields को स्वयं model से bind कर सकता है।

Mike Potel ने 1996 में Taligent के C++ और Java programming मॉडल के लिए MVP का वर्णन किया। Andy Bower और Blair McGlashan ने 2000 में Dolphin Smalltalk के लिए इसे अपनाया और सरल बनाया, जो वह रूप है जिसका अधिकांश बाद के वर्णन पालन करते हैं।

## संरचना

```mermaid
flowchart LR
    User((User)) -- clicks, types --> View
    View -- forwards intent --> Presenter
    Presenter -- queries, commands --> Model
    Model -- results --> Presenter
    Presenter -- updates through view interface --> IView[[View interface]]
    View -. implements .-> IView
```

view, view interface लागू करता है और अपने presenter का एक संदर्भ रखता है। presenter interface का संदर्भ रखता है, कभी ठोस view का नहीं। tests में, interface का एक fake कार्यान्वयन वास्तविक view को पूरी तरह बदल देता है, इसलिए presenter का सादे फ़ंक्शन कॉलों से अभ्यास किया जा सकता है।

## उदाहरण

model पक्ष एक सर्विस है जो orders खोजती है। presenter एक interface के ज़रिए इस पर निर्भर है ताकि tests इसे बदल सकें।

```typescript
export type OrderStatus = "pending" | "shipped" | "canceled";

export interface OrderSummary {
  orderNumber: string;
  customerEmail: string;
  status: OrderStatus;
  totalCents: number;
  placedAt: Date;
}

export interface OrderSearchService {
  search(query: { text: string; status?: OrderStatus }, signal: AbortSignal): Promise<OrderSummary[]>;
}

export interface OrderRow {
  orderNumber: string;
  customer: string;
  status: string;
  total: string;
  placed: string;
}

export interface OrderSearchView {
  setSearching(searching: boolean): void;
  showValidationError(message: string | null): void;
  showOrders(rows: OrderRow[]): void;
  showEmptyMessage(message: string): void;
  showFailure(message: string): void;
}
```

presenter में screen का लिया हर निर्णय है। यह एक पुरानी search को भी रद्द करता है जब एक नई शुरू होती है, एक विवरण जिसे वास्तविक widgets के ज़रिए परखना कष्टदायक है।

```typescript
const ORDER_NUMBER = /^ORD-\d{6}$/;
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export class OrderSearchPresenter {
  private inFlight: AbortController | null = null;

  constructor(private readonly view: OrderSearchView, private readonly service: OrderSearchService) {}

  async search(text: string, status: OrderStatus | "any"): Promise<void> {
    const trimmed = text.trim();
    const looksLikeOrder = trimmed.toUpperCase().startsWith("ORD");
    if (trimmed.length === 0 || (looksLikeOrder && !ORDER_NUMBER.test(trimmed.toUpperCase()))) {
      this.view.showValidationError("Enter a customer email or an order number like ORD-123456.");
      return;
    }
    this.view.showValidationError(null);

    this.inFlight?.abort();
    const controller = new AbortController();
    this.inFlight = controller;
    this.view.setSearching(true);

    try {
      const orders = await this.service.search(
        { text: trimmed, status: status === "any" ? undefined : status },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (orders.length === 0) this.view.showEmptyMessage("No orders match.");
      else this.view.showOrders(orders.map(toRow));
    } catch {
      if (controller.signal.aborted) return;
      this.view.showFailure("Search failed. Check your connection and try again.");
    } finally {
      if (this.inFlight === controller) {
        this.inFlight = null;
        this.view.setSearching(false);
      }
    }
  }
}

function toRow(order: OrderSummary): OrderRow {
  return {
    orderNumber: order.orderNumber,
    customer: order.customerEmail,
    status: order.status[0].toUpperCase() + order.status.slice(1),
    total: currency.format(order.totalCents / 100),
    placed: dates.format(order.placedAt),
  };
}
```

वास्तविक view widgets और interface के बीच एक पतला adapter है। यह click अग्रेषित करता है और वह render करता है जो इसे बताया जाता है।

```typescript
export class DomOrderSearchView implements OrderSearchView {
  private readonly presenter: OrderSearchPresenter;

  constructor(private readonly form: HTMLFormElement, service: OrderSearchService) {
    this.presenter = new OrderSearchPresenter(this, service);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(form);
      void this.presenter.search(String(data.get("query") ?? ""), data.get("status") as OrderStatus | "any");
    });
  }

  setSearching(searching: boolean): void {
    this.form.querySelector<HTMLButtonElement>("button[type=submit]")!.disabled = searching;
    this.form.classList.toggle("busy", searching);
  }

  showValidationError(message: string | null): void {
    this.form.querySelector<HTMLElement>(".validation")!.textContent = message ?? "";
  }

  showOrders(rows: OrderRow[]): void {
    const body = this.form.querySelector<HTMLTableSectionElement>("tbody")!;
    body.replaceChildren(
      ...rows.map((row) => {
        const tr = document.createElement("tr");
        for (const value of [row.orderNumber, row.customer, row.status, row.total, row.placed]) {
          tr.append(Object.assign(document.createElement("td"), { textContent: value }));
        }
        return tr;
      }),
    );
  }

  showEmptyMessage(message: string): void {
    this.showOrders([]);
    this.form.querySelector<HTMLElement>(".notice")!.textContent = message;
  }

  showFailure(message: string): void {
    this.form.querySelector<HTMLElement>(".notice")!.textContent = message;
  }
}
```

और यहाँ लाभ है: एक test जो milliseconds में चलता है, बिना browser के।

```typescript
class FakeView implements OrderSearchView {
  calls: string[] = [];
  setSearching(searching: boolean) { this.calls.push(`searching:${searching}`); }
  showValidationError(message: string | null) { this.calls.push(`validation:${message ?? ""}`); }
  showOrders(rows: OrderRow[]) { this.calls.push(`orders:${rows.map((r) => r.total).join(",")}`); }
  showEmptyMessage(message: string) { this.calls.push(`empty:${message}`); }
  showFailure(message: string) { this.calls.push(`failure:${message}`); }
}

const neverCalled: OrderSearchService = {
  search: () => { throw new Error("service must not be called"); },
};

const view = new FakeView();
await new OrderSearchPresenter(view, neverCalled).search("ORD-12", "any");
console.assert(view.calls.length === 1 && view.calls[0].startsWith("validation:Enter"));
```

## कब उपयोग करें

- एक screen में सार्थक प्रस्तुति तर्क (सत्यापन, सक्षमता नियम, asynchronous कॉलों का क्रम) है जिसे आप तेज़ unit tests से कवर करना चाहते हैं।
- आपके toolkit में कोई मज़बूत data binding नहीं, या आप इस पर निर्भर नहीं होना चाहते (Windows Forms, सादा DOM, पुराने Android views, कई game और embedded उपयोगकर्ता interfaces)।
- आपको एक ही screen व्यवहार के लिए एक से अधिक front end का समर्थन करना पड़ सकता है।
- अलग लोग दृश्य डिज़ाइन और व्यवहार पर काम करते हैं, और एक view interface उन्हें एक साफ़ seam देता है।

## कब उपयोग न करें

- आपका framework ठोस घोषणात्मक data binding देता है; [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/) को कम glue कोड चाहिए होगा।
- आपका framework state से render करता है (React, Elm, SwiftUI); [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/) या सादे घटक एक imperative view interface से अधिक स्वाभाविक फिट हैं।
- screen तुच्छ है (एक पुष्टि dialog, एक स्थिर settings पृष्ठ)। interface और presenter उनमें रखे तर्क से भारी होंगे।
- आप view interface को widget-आकार के methods (`setButton3Color`) बढ़ाने देने से नहीं रुक सकते। उस बिंदु पर presenter layout से जुड़ा है और tests pixel तुच्छताएँ सत्यापित करते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रस्तुति तर्क एक fake view के साथ परखने योग्य है | प्रति screen एक अतिरिक्त interface और class |
| views पतले बनते हैं और toolkit-विशिष्ट कोड अलग होता है | imperative “push” अद्यतन का मतलब data binding से अधिक कोड |
| presenter तर्क toolkits के पार फिर से उपयोग किया जा सकता है | जटिल screens के लिए presenters बड़े हो सकते हैं |
| event से अद्यतन तक स्पष्ट, सुस्पष्ट प्रवाह | presenter और model तर्क के बीच की रेखा धुँधली करना आसान |
| किसी भी toolkit के साथ काम करता है, binding के साथ या बिना | दो रूपांतर (Passive View, Supervising Controller) नामकरण भ्रम पैदा करते हैं |

केंद्रीय तनाव यह है कि view कितना कर सकता है। एक view जो सीधे model से bind करता है (Supervising Controller) में कम कोड लेकिन अधिक अपरीक्षित व्यवहार है। एक view जो कुछ नहीं करता (Passive View) पूरी तरह परखने योग्य है लेकिन हर field के लिए एक setter चाहिए। प्रति screen चुनें: view को तुच्छ केवल-पढ़ने वाले fields bind करने दें, और किसी शर्त, स्वरूप, या क्रम वाली किसी भी चीज़ को presenter में ले जाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **view interface को उपयोगकर्ता की शब्दावली में डिज़ाइन करें।** `showOrders(rows)` एक पुनः डिज़ाइन से बचता है; `setGridDataSource(table)` नहीं।
- **view को प्रदर्शन के लिए तैयार मान सौंपें।** presenter में तिथियों और पैसे का स्वरूपण उस तर्क को परखने योग्य बनाता है और views को मूर्ख रखता है।
- **तय करें कि कौन किसे बनाता है।** “View-first” (view अपना presenter बनाता है, जैसे उदाहरण में) desktop toolkits में आम है। “Presenter-first” (presenter बनाया जाता है और उसे एक view दिया जाता है) dependency injection और navigation frameworks के अनुकूल है। सुसंगत रहें।
- **पुराने async परिणामों से बचाव करें।** रद्दीकरण को अनदेखा करने वाला एक presenter ख़ुशी से एक नई search के ऊपर एक पुरानी search के परिणाम render करेगा।
- **domain नियमों को model में रखें।** अगर presenter discounts की गणना शुरू करता है, तो वे नियम अब एक screen में फँसे हैं।
- **presenter-से-presenter जालों से बचें।** कई presenters से बनी screens के लिए, model, एक event bus, या एक parent presenter के ज़रिए समन्वय करें, presenters को एक-दूसरे के views बुलाने देकर नहीं।

## ज्ञात उपयोग

- टैलिजेंट का CommonPoint application framework, जहाँ Mike Potel ने पैटर्न का वर्णन किया।
- डॉल्फ़िन Smalltalk, जिसका उपयोगकर्ता interface framework MVP पर बना था।
- गूगल वेब टूलकिट (GWT), जिसके दस्तावेज़ीकरण ने बड़े applications के लिए MVP की सिफ़ारिश की।
- कई Windows Forms और Jetpack-पूर्व Android codebases, जहाँ उन platforms पर binding-आधारित दृष्टिकोण मानक बनने से पहले screens को परखने योग्य बनाने का आम तरीक़ा MVP था।

## संबंधित पैटर्न

- [पैसिव व्यू](../पैसिव-व्यू/): सबसे कठोर MVP रूपांतर, जहाँ view में कोई तर्क नहीं और presenter हर field सेट करता है।
- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): पूर्वज; MVP प्रस्तुति तर्क को view से बाहर ले जाता है और निम्न-स्तरीय controllers को एक presenter से बदलता है।
- [प्रेज़ेंटेशन मॉडल](../प्रेज़ेंटेशन-मॉडल/): वही तर्क एक view-स्वतंत्र object में रखता है लेकिन view को इसे धकेले जाने के बजाय इससे state खींचने देता है।
- [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/): Presentation Model और एक binding framework; कोई view interface नहीं चाहिए।
- [हम्बल ऑब्जेक्ट](../हम्बल-ऑब्जेक्ट/): MVP के पीछे का testing विचार; कठिन-परख हिस्से (view) को इतना सरल बनाएँ कि इसे मुश्किल से tests चाहिए।
- [टेस्ट डबल](../टेस्ट-डबल/): presenters परखने के लिए उपयोग किया fake view।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): presenters अक्सर model बदलावों के बारे में कैसे जानते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Mike Potel, “MVP: Model-View-Presenter, The Taligent Programming Model for C++ and Java”, Taligent, Inc., 1996।
- Andy Bower और Blair McGlashan, “Twisting the Triad: The Evolution of the Dolphin Smalltalk MVP Application Framework”, ESUG, 2000।
- Martin Fowler, “GUI Architectures”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, “Supervising Controller”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/SupervisingPresenter.html>
- Martin Fowler, “Passive View”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/PassiveScreen.html>
- Martin Fowler, “Retirement note for Model View Presenter Pattern”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/ModelViewPresenter.html>
- Michael Feathers, “The Humble Dialog Box”, Object Mentor, 2002।
- GWT Project, “Large scale application development and MVP”। <https://www.gwtproject.org/articles/mvp-architecture.html>
- Wikipedia, “Model–view–presenter”। <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93presenter>
