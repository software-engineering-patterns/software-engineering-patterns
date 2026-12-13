---
title: पैसिव व्यू
slug: पैसिव-व्यू
category: user-interface
kind: pattern
summary: view को बिना किसी तर्क वाले widgets का एक समूह बनाएँ, और एक presenter को इससे इनपुट पढ़ने और इसमें हर मान और state लिखने दें, ताकि पूरी screen का व्यवहार view के बिना परखा जा सके।
aliases:
  - पैसिव व्यू
  - निष्क्रिय व्यू
  - Passive View
tags:
  - user-interface
  - presentation
  - testability
  - test-doubles
related:
  - मॉडल-व्यू-प्रेज़ेंटर
  - प्रेज़ेंटेशन-मॉडल
  - मॉडल-व्यू-व्यूमॉडल
  - हम्बल-ऑब्जेक्ट
  - टेस्ट-डबल
  - मॉडल-व्यू-कंट्रोलर
---
# पैसिव व्यू

## सारांश

Passive View [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/) का सबसे कठोर रूप है। view में कोई तर्क नहीं होता और यह model को नहीं जानता; यह केवल अपने widgets के लिए सरल getters और setters उजागर करता है और उपयोगकर्ता events अग्रेषित करता है। एक presenter (कभी-कभी controller कहा जाता है) हर event संभालता है, view से मान पढ़ता है, model से बात करता है, और हर field, label, और enabled flag वापस view में लिखता है। क्योंकि view टूटने के लिए बहुत सरल है, आप इसे एक fake से बदलकर पूरी screen परख सकते हैं।

## उद्देश्य

हर निर्णय को view से बाहर ले जाकर, view और model के बीच के synchronization सहित, एक उपयोगकर्ता interface की परखने योग्य सतह को अधिकतम करें, ताकि एकमात्र अपरीक्षित कोड तुच्छ assignments की एक परत हो।

## समस्या

एक customer support उपकरण में refund screen की कल्पना करें। एक agent एक order खोलता है, ग्राहक, order योग, और जो पहले से refund हो चुका है देखता है। वे एक refund राशि टाइप करते हैं और एक कारण चुनते हैं। screen दिखाती है कि कितना refund योग्य बचेगा। अगर राशि 200 dollars से अधिक है या कारण “Goodwill” है, तो एक “Manager approval required” सूचना दिखती है और बटन label “Refund” से “Request approval” में बदलता है। refund योग्य शेष से ऊपर की राशि एक त्रुटि दिखाती है और बटन अक्षम करती है। “12.5” टाइप करना ठीक है; “12.555” या “abc” टाइप करना नहीं।

यह बहुत सारा व्यवहार है, और इसके हर टुकड़े ने किसी न किसी बिंदु पर एक घटना का कारण बना है। किसी ने एक बार एक order दो बार refund किया क्योंकि शेष राशि ताज़ा नहीं हुई। [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/) के Supervising Controller रूप के साथ, आप order योग और refund की गई राशि को सीधे view से model तक bind कर सकते हैं, और केवल जटिल व्यवहार को presenter के ज़रिए route कर सकते हैं। यह “शेष राशि” प्रदर्शन को, जो ठीक वही है जो विफल हुआ, अपरीक्षित binding कोड में छोड़ देता है। आपको ऐसे tests चाहिए जो assert कर सकें “50 टाइप करने के बाद, शेष label $30.00 पढ़ता है और बटन सक्षम है”, एक browser या एक desktop runtime शुरू किए बिना।

## संदर्भ और प्रभावी कारक

- **view परखने में सबसे कठिन चीज़ है।** widget toolkits को एक display, एक event loop, या एक browser चाहिए, और उनके विरुद्ध tests धीमे और नाज़ुक हैं।
- **synchronization bugs वास्तविक bugs हैं।** “label ताज़ा नहीं हुआ” उपयोगकर्ता interface दोषों की एक आम श्रेणी है, और binding कोड इससे मुक्त नहीं।
- **आप पूर्ण नियंत्रण चाहते हैं।** कुछ screens को अद्यतनों का सटीक क्रम चाहिए, या data binding के बिना toolkits पर काम करना होता है।
- **परोक्षता की लागत।** हर दृश्य तत्व को एक setter चाहिए, और हर इनपुट को एक getter या एक event, जिसका मतलब binding से अधिक कोड है।
- **view की सरलता ही पूरा दाँव है।** अगर view कोई तर्क बढ़ाता है, तो यह फिर से अपरीक्षित तर्क बन जाता है।

## समाधान

view को एक [हम्बल ऑब्जेक्ट](../हम्बल-ऑब्जेक्ट/) तक घटाएँ: कुछ इतना सरल कि आप tests के बिना इस पर भरोसा कर सकें। बाक़ी सब कुछ एक presenter में रखें।

प्रतिभागी हैं:

- **Model**: domain objects और सर्विसें (orders, refund नीति, payments API)।
- **View**: widgets। यह केवल आदिम संक्रियाओं से बना एक view interface लागू करता है: यह पाठ सेट करें, यह flag सेट करें, यह इनपुट पढ़ें, और “जब उपयोगकर्ता X करे तो presenter को बताएँ”। इसमें कोई शर्तें नहीं और model का कोई संदर्भ नहीं।
- **View interface**: वह अनुबंध जिसके विरुद्ध presenter प्रोग्राम करता है। tests इसे एक [टेस्ट डबल](../टेस्ट-डबल/) से लागू करते हैं जो state दर्ज करता है।
- **Presenter**: हर उपयोगकर्ता event संभालता है, view से इनपुट पढ़ता है, इसे सत्यापित और parse करता है, model बुलाता है, हर प्रदर्शन मान की गणना करता है, और हर एक को view में लिखता है।

सामान्य MVP पैटर्न से अंतर एक तीखे परिणाम के साथ मात्रा का मामला है। Supervising Controller में, view सरल मानों को स्वयं model से bind कर सकता है और presenter केवल जटिल तर्क के लिए आता है। Passive View में, view कभी model नहीं देखता, इसलिए परखने के लिए कोई binding नहीं और model से screen तक कोई पथ नहीं जो presenter को बायपास करे। [प्रेज़ेंटेशन मॉडल](../प्रेज़ेंटेशन-मॉडल/) से अंतर दिशा है: वहाँ, view screen के एक model से state खींचता है; यहाँ, presenter state को view में धकेलता है।

Martin Fowler ने 2006 में Passive View का नामकरण किया, जब उन्होंने MVP को Passive View और Supervising Controller में बाँटा। विचार पुराना है: Michael Feathers के 2002 के लेख “The Humble Dialog Box” ने dialogs को “humble” बनाने का वर्णन किया ताकि उनके तर्क को परखा जा सके, और इस शब्द ने बाद में अधिक सामान्य Humble Object पैटर्न को अपना नाम दिया।

## संरचना

```mermaid
sequenceDiagram
    actor Agent
    participant View
    participant Presenter
    participant Model
    Agent->>View: types "50"
    View->>Presenter: amountChanged()
    Presenter->>View: getAmountText()
    View-->>Presenter: "50"
    Presenter->>Model: check refund policy
    Model-->>Presenter: allowed, no approval needed
    Presenter->>View: setRemainingText("$30.00")
    Presenter->>View: setAmountError(null)
    Presenter->>View: setSubmitEnabled(true)
```

view तक पहुँचने वाला हर तीर एक आदिम setter है, और view से हर तीर एक खाली सूचना या एक getter है। presenter सारी सोच करता है। एक test में, view lifeline एक fake object है, और assertions उसे प्राप्त मानों की जाँच करते हैं।

## उदाहरण

view interface जान-बूझकर निम्न-स्तरीय है। यह widgets में बोलता है, domain शब्दों में नहीं, क्योंकि view को कुछ भी व्याख्या नहीं करनी चाहिए।

```typescript
export type RefundReason = "damaged" | "late" | "wrong-item" | "goodwill";

export interface RefundView {
  // Inputs
  getAmountText(): string;
  getReason(): RefundReason | "";
  // Outputs
  setCustomerText(text: string): void;
  setOrderTotalText(text: string): void;
  setRemainingText(text: string): void;
  setAmountError(text: string | null): void;
  setApprovalNoticeVisible(visible: boolean): void;
  setSubmitLabel(text: string): void;
  setSubmitEnabled(enabled: boolean): void;
  setBusy(busy: boolean): void;
  showResult(text: string): void;
  // Event wiring
  onAmountChanged(handler: () => void): void;
  onReasonChanged(handler: () => void): void;
  onSubmit(handler: () => void): void;
}
```

presenter parsing, नीति जाँचों, स्वरूपण, और हर enable या visible flag का स्वामी है।

```typescript
export interface Order { id: string; customerName: string; totalCents: number; refundedCents: number }

export interface RefundService {
  refund(orderId: string, amountCents: number, reason: RefundReason): Promise<{ reference: string }>;
  requestApproval(orderId: string, amountCents: number, reason: RefundReason): Promise<{ ticket: string }>;
}

const APPROVAL_THRESHOLD_CENTS = 200_00;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const fmt = (cents: number) => money.format(cents / 100);

function parseAmount(text: string): number | null {
  const match = /^\s*\$?(\d{1,7})(?:\.(\d{1,2}))?\s*$/.exec(text);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "0").padEnd(2, "0"));
}

export class RefundPresenter {
  private busy = false;

  constructor(private readonly view: RefundView, private order: Order, private readonly service: RefundService) {
    view.onAmountChanged(() => this.refresh());
    view.onReasonChanged(() => this.refresh());
    view.onSubmit(() => void this.submit());
    view.setCustomerText(order.customerName);
    view.setOrderTotalText(`${fmt(order.totalCents)} (refunded so far: ${fmt(order.refundedCents)})`);
    this.refresh();
  }

  private get refundableCents(): number {
    return this.order.totalCents - this.order.refundedCents;
  }

  private evaluate(): { amount: number | null; error: string | null; needsApproval: boolean } {
    const text = this.view.getAmountText();
    if (text.trim() === "") return { amount: null, error: null, needsApproval: false };
    const amount = parseAmount(text);
    if (amount === null) return { amount: null, error: "Enter an amount like 12.50.", needsApproval: false };
    if (amount === 0) return { amount: null, error: "The amount must be more than zero.", needsApproval: false };
    if (amount > this.refundableCents) return { amount: null, error: `At most ${fmt(this.refundableCents)} can be refunded.`, needsApproval: false };
    const needsApproval = amount > APPROVAL_THRESHOLD_CENTS || this.view.getReason() === "goodwill";
    return { amount, error: null, needsApproval };
  }

  private refresh(): void {
    const { amount, error, needsApproval } = this.evaluate();
    this.view.setAmountError(error);
    this.view.setRemainingText(fmt(this.refundableCents - (amount ?? 0)));
    this.view.setApprovalNoticeVisible(needsApproval);
    this.view.setSubmitLabel(needsApproval ? "Request approval" : "Refund");
    this.view.setSubmitEnabled(!this.busy && amount !== null && this.view.getReason() !== "");
    this.view.setBusy(this.busy);
  }

  private async submit(): Promise<void> {
    const { amount, needsApproval } = this.evaluate();
    const reason = this.view.getReason();
    if (this.busy || amount === null || reason === "") return;
    this.busy = true;
    this.refresh();
    try {
      if (needsApproval) {
        const { ticket } = await this.service.requestApproval(this.order.id, amount, reason);
        this.view.showResult(`Sent for approval (ticket ${ticket}).`);
      } else {
        const { reference } = await this.service.refund(this.order.id, amount, reason);
        this.order = { ...this.order, refundedCents: this.order.refundedCents + amount };
        this.view.setOrderTotalText(`${fmt(this.order.totalCents)} (refunded so far: ${fmt(this.order.refundedCents)})`);
        this.view.showResult(`Refunded ${fmt(amount)} (reference ${reference}).`);
      }
    } catch {
      this.view.showResult("The refund failed. Nothing was charged back; try again.");
    } finally {
      this.busy = false;
      this.refresh();
    }
  }
}
```

वास्तविक view assignments और event अग्रेषण के अलावा कुछ नहीं। इसमें एक भी `if` नहीं जो एक व्यावसायिक निर्णय लेता है।

```typescript
export class DomRefundView implements RefundView {
  constructor(private readonly root: HTMLElement) {}
  private q<T extends HTMLElement>(selector: string): T { return this.root.querySelector<T>(selector)!; }

  getAmountText() { return this.q<HTMLInputElement>("#amount").value; }
  getReason() { return this.q<HTMLSelectElement>("#reason").value as RefundReason | ""; }
  setCustomerText(text: string) { this.q("#customer").textContent = text; }
  setOrderTotalText(text: string) { this.q("#order-total").textContent = text; }
  setRemainingText(text: string) { this.q("#remaining").textContent = text; }
  setAmountError(text: string | null) { this.q("#amount-error").textContent = text ?? ""; }
  setApprovalNoticeVisible(visible: boolean) { this.q("#approval-notice").hidden = !visible; }
  setSubmitLabel(text: string) { this.q("#submit").textContent = text; }
  setSubmitEnabled(enabled: boolean) { this.q<HTMLButtonElement>("#submit").disabled = !enabled; }
  setBusy(busy: boolean) { this.root.toggleAttribute("aria-busy", busy); }
  showResult(text: string) { this.q("#result").textContent = text; }
  onAmountChanged(handler: () => void) { this.q("#amount").addEventListener("input", handler); }
  onReasonChanged(handler: () => void) { this.q("#reason").addEventListener("change", handler); }
  onSubmit(handler: () => void) { this.q("#submit").addEventListener("click", handler); }
}

declare const refundService: RefundService;

new RefundPresenter(
  new DomRefundView(document.getElementById("refund")!),
  { id: "ORD-104233", customerName: "Priya Natarajan", totalCents: 80_00, refundedCents: 0 },
  refundService,
);
```

fake view fields में state रखता है और test को “टाइप” करने देता है। test ठीक वह जाँचता है जो agent देखेगा।

```typescript
class FakeRefundView implements RefundView {
  amountText = ""; reason: RefundReason | "" = "";
  remaining = ""; amountError: string | null = null; approvalVisible = false;
  submitLabel = ""; submitEnabled = false; result = "";
  private handlers: Record<"amount" | "reason" | "submit", () => void> = { amount: () => {}, reason: () => {}, submit: () => {} };

  getAmountText() { return this.amountText; }
  getReason() { return this.reason; }
  setCustomerText() {}
  setOrderTotalText() {}
  setRemainingText(text: string) { this.remaining = text; }
  setAmountError(text: string | null) { this.amountError = text; }
  setApprovalNoticeVisible(visible: boolean) { this.approvalVisible = visible; }
  setSubmitLabel(text: string) { this.submitLabel = text; }
  setSubmitEnabled(enabled: boolean) { this.submitEnabled = enabled; }
  setBusy() {}
  showResult(text: string) { this.result = text; }
  onAmountChanged(h: () => void) { this.handlers.amount = h; }
  onReasonChanged(h: () => void) { this.handlers.reason = h; }
  onSubmit(h: () => void) { this.handlers.submit = h; }

  type(amount: string) { this.amountText = amount; this.handlers.amount(); }
  choose(reason: RefundReason) { this.reason = reason; this.handlers.reason(); }
}

const fake = new FakeRefundView();
new RefundPresenter(fake, { id: "ORD-1", customerName: "Test", totalCents: 80_00, refundedCents: 0 }, {
  refund: async () => ({ reference: "RF-9" }),
  requestApproval: async () => ({ ticket: "AP-3" }),
});
fake.type("50");
fake.choose("damaged");
console.assert(fake.remaining === "$30.00" && fake.submitEnabled && fake.submitLabel === "Refund");
fake.choose("goodwill");
console.assert(fake.approvalVisible && fake.submitLabel === "Request approval");
fake.type("95");
console.assert(fake.amountError === "At most $80.00 can be refunded." && !fake.submitEnabled);
```

## कब उपयोग करें

- screen जोखिम वहन करती है (पैसा, चिकित्सा डेटा, अनुमतियाँ) और आप चाहते हैं कि हर दृश्य मान और state तेज़ tests से कवर हो।
- आपके toolkit में कोई data binding नहीं, या इसकी binding अविश्वसनीय या परखने में कठिन है।
- आपको widget अद्यतनों के क्रम और समय पर सटीक नियंत्रण चाहिए।
- आप चाहते हैं कि view को एक designer द्वारा, या एक अलग toolkit द्वारा, किसी व्यवहार को छुए बिना बदला जा सके।
- आप एक legacy form पर tests जोड़ रहे हैं: एक Passive View presenter निकालना एक यांत्रिक, कम-जोखिम refactoring है।

## कब उपयोग न करें

- आपके platform में अच्छी data binding है; [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/) बहुत कम glue कोड के साथ समान परखने योग्यता देता है।
- screen अधिकतर कम व्यवहार के साथ डेटा प्रदर्शित करती है। प्रति field एक setter शुद्ध औपचारिकता है; एक सादे object से rendered एक template, या Supervising Controller, पर्याप्त है।
- आप state से घोषणात्मक रूप से render करते हैं (React, SwiftUI, Elm)। imperative setters framework से लड़ते हैं; इसके बजाय [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/) या एक view model उपयोग करें।
- बहुत बड़े या अत्यधिक गतिशील views (हज़ारों cells वाले grids, canvases)। एक setter-प्रति-तत्व interface बोझिल और धीमा हो जाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लगभग सारा screen व्यवहार unit-परखने योग्य है | शब्दबहुल: हर output के लिए एक setter, हर इनपुट के लिए एक getter या event |
| view तुच्छ है, इसलिए अपरीक्षित कोड न्यूनतम है | जटिल screens के लिए presenters बड़े हो सकते हैं |
| model से screen तक कोई छिपे binding पथ नहीं | view interface layout से बँधा है और इसके साथ बदलता है |
| किसी भी toolkit पर काम करता है, binding के बिना वालों सहित | सूक्ष्म setter कॉलें अनावश्यक फिर से बनने का कारण बन सकती हैं |
| अद्यतन क्रम पर सटीक नियंत्रण | Supervising Controller या MVVM से अनुरक्षित करने के लिए अधिक कोड |

केंद्रीय तनाव परखने योग्यता बनाम शब्दबहुलता है। Passive View view को कुछ भी करने देने से इनकार करके सबसे बड़ी संभव परखी सतह ख़रीदता है, और इसकी क़ीमत boilerplate में चुकाता है: हर label एक interface पर एक method, वास्तविक view पर एक method, और fake पर एक method है। इसे वहाँ उपयोग करें जहाँ दोष महँगे हैं, और जहाँ screen अधिकतर प्रदर्शन है वहाँ Supervising Controller या MVVM स्वीकार करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **view में कोई शर्तें नहीं।** अगर आप स्वयं को view में `if` लिखते पाते हैं, तो निर्णय को presenter में ले जाएँ और परिणाम एक flag या string के रूप में पास करें।
- **presenter को toolkit प्रकारों से मुक्त रखें।** इसे बिना DOM या windowing library के एक test runner में compile और चलना चाहिए।
- **एक refresh method।** सारी व्युत्पन्न state की एक जगह फिर से गणना करना और धकेलना, जैसा ऊपर `refresh` करता है, “इस शाखा में label अद्यतन करना भूल गए” bug रोकता है जिसे Passive View समाप्त करने के लिए है।
- **state-आधारित fakes कॉल-दर्ज करने वाले mocks से बेहतर हैं।** एक fake view जो हर field का अंतिम मान संग्रहीत करता है tests को उस तरह पढ़ाता है जो उपयोगकर्ता देखता है, और setter कॉलों का क्रम बदलने वाली refactorings से बचता है।
- **view से पढ़ना ठीक है।** presenter उन्हें cache करने के बजाय माँग पर इनपुट मान (`getAmountText`) खींच सकता है; यह view को उपयोगकर्ता द्वारा टाइप किए का एकमात्र स्रोत रखता है।
- **interface बढ़ने पर setters को समूहित करें।** बड़ी screens के लिए, view interface को panel के अनुसार बाँटें और हर panel को अपना presenter दें।

## ज्ञात उपयोग

- माइकल फ़ेदर्स का Humble Dialog Box, dialog तर्क को एक humble view interface के पीछे एक परखने योग्य “smart object” में निकालने की 2002 की तकनीक, जिसे Passive View औपचारिक बनाता है।
- कई Windows Forms, Swing, और Jetpack-पूर्व Android applications ने कमज़ोर या कोई binding समर्थन न होने वाले platforms पर screens को unit test करने के लिए Passive View presenters उपयोग किए। ये अधिकतर आंतरिक codebases हैं, इसलिए इसे एक नामित product के बजाय एक व्यापक अभ्यास मानें।

## संबंधित पैटर्न

- [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/): वह परिवार जिससे Passive View संबंधित है; Supervising Controller ढीला सहोदर है जो view को स्वयं सरल डेटा bind करने देता है।
- [प्रेज़ेंटेशन मॉडल](../प्रेज़ेंटेशन-मॉडल/): वही तर्क view के बाहर रखता है लेकिन view को इसे धकेले जाने के बजाय state खींचने देता है।
- [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/): हाथ से लिखे setters को एक binding engine से बदलता है।
- [हम्बल ऑब्जेक्ट](../हम्बल-ऑब्जेक्ट/): सामान्य testing पैटर्न; passive view humble object है।
- [टेस्ट डबल](../टेस्ट-डबल/): वह fake view जो presenter tests संभव बनाता है।
- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): वह पूर्वज जिसमें views model का अवलोकन करते हैं और प्रस्तुति तर्क रखते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “Passive View”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/PassiveScreen.html>
- Martin Fowler, “Supervising Controller”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/SupervisingPresenter.html>
- Martin Fowler, “GUI Architectures”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, “Retirement note for Model View Presenter Pattern”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/ModelViewPresenter.html>
- Michael Feathers, “The Humble Dialog Box”, Object Mentor, 2002।
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007, “Humble Object”। <http://xunitpatterns.com/Humble%20Object.html>
- Martin Fowler, “Humble Object”, martinfowler.com bliki। <https://martinfowler.com/bliki/HumbleObject.html>
- Mike Potel, “MVP: Model-View-Presenter, The Taligent Programming Model for C++ and Java”, Taligent, Inc., 1996।
