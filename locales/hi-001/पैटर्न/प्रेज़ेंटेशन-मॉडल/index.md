---
title: प्रेज़ेंटेशन मॉडल
slug: प्रेज़ेंटेशन-मॉडल
category: user-interface
kind: pattern
summary: एक screen की state और व्यवहार को एक class में दर्शाएँ जो किसी भी उपयोगकर्ता interface toolkit से स्वतंत्र है, और वास्तविक view को एक पतली परत के रूप में रखें जो इसके साथ समन्वय करती है।
aliases:
  - प्रेज़ेंटेशन मॉडल
  - प्रस्तुति मॉडल
  - एप्लिकेशन मॉडल
  - Presentation Model
  - Application Model
tags:
  - user-interface
  - presentation
  - testability
  - separation-of-concerns
related:
  - मॉडल-व्यू-व्यूमॉडल
  - मॉडल-व्यू-प्रेज़ेंटर
  - पैसिव-व्यू
  - मॉडल-व्यू-कंट्रोलर
  - हम्बल-ऑब्जेक्ट
  - ऑब्ज़र्वर
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
---
# प्रेज़ेंटेशन मॉडल

## सारांश

एक Presentation Model एक सामान्य class है जो एक screen को मॉडल करता है: वह जो मान प्रदर्शित करती है, कौन से controls सक्षम हैं, क्या चयनित है, और उपयोगकर्ता के कार्य करने पर क्या होता है। यह widgets के बारे में कुछ नहीं जानता। वास्तविक view एक पतला shell है जो presentation model से मानों को widgets में कॉपी करता है और उपयोगकर्ता बदलावों को वापस भेजता है। क्योंकि screen का तर्क एक सादे object में रहता है, आप इसे एक उपयोगकर्ता interface के बिना परख सकते हैं।

## अन्य नाम

एप्लिकेशन मॉडल (Application Model), एक समान विचार के लिए पुराना VisualWorks Smalltalk नाम। [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/) वही पैटर्न है जो data-binding engine वाले platforms के लिए विशेषीकृत है, और इसका “view model” दूसरे नाम से एक presentation model है।

## उद्देश्य

एक view की state और व्यवहार को एक model class में बाहर निकालें जो toolkit से स्वतंत्र है, ताकि view screen पर उस class का एक प्रक्षेपण बन जाए, और तर्क को परखा और फिर से उपयोग किया जा सके।

## समस्या

एक clinic scheduling सिस्टम में एक appointment booking dialog पर विचार करें। receptionist एक practitioner चुनता है, जो चुने दिन के लिए उस practitioner के ख़ाली slots लोड करता है। एक slot चुनना इसकी लंबाई दिखाता है। एक “Send reminder” checkbox appointment से कितना पहले भेजना है इसके लिए एक dropdown सक्षम करता है, लेकिन dropdown केवल वे lead times देता है जो slot से पहले फिट हों (तीन घंटे में एक appointment के लिए कोई “24 घंटे पहले” नहीं)। Book बटन सक्षम होता है जब एक slot चयनित हो और, अगर एक text reminder माँगा गया है, तो रोगी का एक phone नंबर दर्ज हो। dialog शीर्षक “Book with Dr. Okafor” पढ़ता है या “Book appointment” जब कोई चुना नहीं गया।

इनमें से कोई भी नियम domain नियम नहीं; clinic का scheduling engine परवाह नहीं करता कि एक dropdown सक्षम है या नहीं। वे इस screen के बारे में नियम हैं। उन्हें widget event handlers में रखें और आपको सामान्य परिणाम मिलता है: “क्या Book सक्षम है” का तर्क पाँच change handlers में फैला है, हर एक इसकी थोड़ी अलग ढंग से फिर से गणना करता है, और इसे परखने का मतलब एक वास्तविक dialog चलाना है।

[मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/) इसे एक presenter द्वारा हर बदलाव को एक view interface में धकेलकर हल करता है। यह काम करता है, लेकिन इतनी परस्पर-निर्भर state वाली screen के लिए, presenter “X बदलने के बाद, setY, setZ, और setW बुलाएँ” कथनों की एक सूची में बदल जाता है। आप बल्कि एक object चाहेंगे जो बस screen की state है, जिसे कोई भी view पढ़ सकता है।

## संदर्भ और प्रभावी कारक

- **screen state domain state से समृद्ध है।** चयन, सक्षमता, दृश्यता, और प्रदर्शन पाठ केवल screen के कारण मौजूद हैं।
- **उस state को tests चाहिए।** सक्षमता और filtering नियम अक्सर टूटते हैं और अलगाव में परखने में सस्ते हैं।
- **views को sync में रहना चाहिए।** कुछ को presentation model और widgets के बीच state कॉपी करनी है, और वह कोड कहीं रहना चाहिए।
- **model को toolkit-मुक्त रहना चाहिए।** जिस क्षण यह एक widget प्रकार का संदर्भ लेता है, यह अब परखने योग्य या पुन: प्रयोज्य नहीं।
- **हर platform bind नहीं करता।** एक binding engine के बिना, synchronization हाथ से लिखा जाता है; एक के साथ, इसका अधिकांश ग़ायब हो जाता है।

## समाधान

प्रति screen (या प्रति महत्वपूर्ण panel) एक presentation model बनाएँ। यह view द्वारा दिखाए सभी डेटा की एक प्रति रखता है, प्रदर्शन के लिए तैयार रूप में, साथ ही हर flag जिसकी view को ज़रूरत है (सक्षम, दृश्य, चयनित), और यह हर उपयोगकर्ता action के लिए methods उजागर करता है। यह लोड और सहेजने के लिए domain model और सर्विसों से बात करता है।

प्रतिभागी हैं:

- **Domain model**: scheduling engine, रोगी records, इत्यादि। screens से अनजान।
- **Presentation model**: view का एक अमूर्तन। यह screen state को सादी properties के रूप में रखता है, `canBook` जैसे flags व्युत्पन्न करता है, और `selectPractitioner` जैसी actions उजागर करता है। यह domain model का संदर्भ लेता है, कभी view का नहीं।
- **View**: widgets और synchronization कोड। यह उपयोगकर्ता इनपुट को presentation model में लिखता है, इसकी actions invoke करता है, और इसकी properties से widgets ताज़ा करता है।

दिलचस्प डिज़ाइन निर्णय यह है कि synchronization कोड कहाँ रहता है। Fowler दोनों विकल्पों का वर्णन करते हैं। सामान्य चुनाव इसे view में रखना है: view presentation model का संदर्भ लेता है, और हर उपयोगकर्ता event के बाद यह पूरी state वापस पढ़ता है (एक “सब कुछ ताज़ा करें” दृष्टिकोण)। विकल्प इसे presentation model में रखता है, जिसे फिर view का एक संदर्भ चाहिए; यह शायद ही कभी इसके लायक है, क्योंकि यह वह युग्मन फिर से लाता है जिसे पैटर्न हटाने के लिए है। अगर आपके platform में एक binding engine है, तो binder आपके लिए synchronization करता है, और आप MVVM पर पहुँच गए हैं।

यह MVP से मुख्य अंतर है। MVP में view को बताया जाता है कि क्या प्रदर्शित करना है; Presentation Model में view पूछता है। presentation model को पता नहीं कि कितने views इसे पढ़ते हैं, या कैसे।

## संरचना

```mermaid
flowchart LR
    User((User)) -- edits, clicks --> View
    View -- writes input, calls actions --> PM[Presentation model]
    View -- reads state on refresh --> PM
    PM -- loads, saves --> Domain[Domain model and services]
```

view presentation model का एक संदर्भ रखता है और presentation model domain का एक संदर्भ रखता है। presentation model से view तक कोई तीर नहीं। हर उपयोगकर्ता action के बाद view presentation model में कॉल करता है और फिर इससे अपने widgets ताज़ा करता है। वैकल्पिक रूप से, presentation model एक अकेला “changed” event (एक [ऑब्ज़र्वर](../ऑब्ज़र्वर/)) उठाता है ताकि view asynchronous loads के बाद भी ताज़ा हो।

## उदाहरण

booking dialog का presentation model screen की सारी state और नियम रखता है। यह समयों को स्वरूपित करता है, reminder विकल्पों को filter करता है, और तय करता है कि क्या सक्षम है, किसी widget के संदर्भ के बिना।

```typescript
export interface Practitioner { id: string; name: string }
export interface Slot { start: Date; minutes: number }
export interface Patient { id: string; name: string; phone: string | null }

export interface SchedulingService {
  practitioners(): Promise<Practitioner[]>;
  freeSlots(practitionerId: string, day: Date): Promise<Slot[]>;
  book(request: { practitionerId: string; patientId: string; start: Date; reminderMinutesBefore: number | null }): Promise<{ confirmation: string }>;
}

const REMINDER_OPTIONS = [15, 60, 24 * 60] as const;
const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

export class BookingPresentationModel {
  practitioners: Practitioner[] = [];
  slots: Slot[] = [];
  selectedPractitionerId: string | null = null;
  selectedSlotIndex: number | null = null;
  sendReminder = false;
  reminderMinutesBefore: number = REMINDER_OPTIONS[1];
  isBusy = false;
  message: string | null = null;

  private readonly listeners = new Set<() => void>();

  constructor(private readonly service: SchedulingService, private readonly patient: Patient, private readonly day: Date, private readonly now: () => Date = () => new Date()) {}

  onChange(listener: () => void): void { this.listeners.add(listener); }
  private changed(): void { this.listeners.forEach((l) => l()); }

  // Derived, display-ready state
  get title(): string {
    const p = this.practitioners.find((x) => x.id === this.selectedPractitionerId);
    return p ? `Book with ${p.name}` : "Book appointment";
  }
  get slotLabels(): string[] {
    return this.slots.map((s) => `${timeFormat.format(s.start)} (${s.minutes} min)`);
  }
  get selectedSlot(): Slot | null {
    return this.selectedSlotIndex === null ? null : this.slots[this.selectedSlotIndex] ?? null;
  }
  get reminderOptions(): Array<{ minutes: number; label: string }> {
    const slot = this.selectedSlot;
    const minutesUntil = slot ? (slot.start.getTime() - this.now().getTime()) / 60_000 : Infinity;
    return REMINDER_OPTIONS.filter((m) => m < minutesUntil).map((m) => ({ minutes: m, label: m >= 60 ? `${m / 60} hour(s) before` : `${m} minutes before` }));
  }
  get isReminderPickerEnabled(): boolean {
    return this.sendReminder && this.reminderOptions.length > 0;
  }
  get phoneWarning(): string | null {
    return this.sendReminder && !this.patient.phone ? `${this.patient.name} has no phone number on file.` : null;
  }
  get canBook(): boolean {
    return !this.isBusy && this.selectedSlot !== null && this.phoneWarning === null;
  }

  // Actions
  async load(): Promise<void> {
    this.practitioners = await this.service.practitioners();
    this.changed();
  }

  async selectPractitioner(id: string): Promise<void> {
    this.selectedPractitionerId = id;
    this.selectedSlotIndex = null;
    this.slots = [];
    this.isBusy = true;
    this.changed();
    try {
      const slots = await this.service.freeSlots(id, this.day);
      if (this.selectedPractitionerId === id) this.slots = slots; // ignore stale replies
    } finally {
      this.isBusy = false;
      this.changed();
    }
  }

  selectSlot(index: number | null): void {
    this.selectedSlotIndex = index;
    const allowed = this.reminderOptions.map((o) => o.minutes);
    if (!allowed.includes(this.reminderMinutesBefore)) this.reminderMinutesBefore = allowed.at(-1) ?? REMINDER_OPTIONS[0];
  }

  async book(): Promise<void> {
    const slot = this.selectedSlot;
    if (!this.canBook || !slot || !this.selectedPractitionerId) return;
    this.isBusy = true;
    this.changed();
    try {
      const { confirmation } = await this.service.book({
        practitionerId: this.selectedPractitionerId,
        patientId: this.patient.id,
        start: slot.start,
        reminderMinutesBefore: this.isReminderPickerEnabled ? this.reminderMinutesBefore : null,
      });
      this.message = `Booked. Confirmation ${confirmation}.`;
    } catch {
      this.message = "That slot was just taken. Pick another.";
    } finally {
      this.isBusy = false;
      this.changed();
    }
  }
}
```

view presentation model का संदर्भ लेता है, इसमें इनपुट लिखता है, और इससे हर widget ताज़ा करता है। यह “सब ताज़ा करें” दृष्टिकोण सरल है और ग़लत करना कठिन है।

```typescript
function queryElements(root: HTMLElement) {
  return {
    title: root.querySelector<HTMLElement>("h2")!,
    practitioner: root.querySelector<HTMLSelectElement>("#practitioner")!,
    slot: root.querySelector<HTMLSelectElement>("#slot")!,
    reminder: root.querySelector<HTMLInputElement>("#send-reminder")!,
    reminderLead: root.querySelector<HTMLSelectElement>("#reminder-lead")!,
    warning: root.querySelector<HTMLElement>(".warning")!,
    message: root.querySelector<HTMLElement>(".message")!,
    book: root.querySelector<HTMLButtonElement>("#book")!,
  };
}

export class BookingDialogView {
  private readonly el: ReturnType<typeof queryElements>;

  constructor(root: HTMLElement, private readonly model: BookingPresentationModel) {
    this.el = queryElements(root);
    model.onChange(() => this.refresh());
    this.el.practitioner.addEventListener("change", () => void model.selectPractitioner(this.el.practitioner.value));
    this.el.slot.addEventListener("change", () => { model.selectSlot(this.el.slot.value === "" ? null : Number(this.el.slot.value)); this.refresh(); });
    this.el.reminder.addEventListener("change", () => { model.sendReminder = this.el.reminder.checked; this.refresh(); });
    this.el.reminderLead.addEventListener("change", () => { model.reminderMinutesBefore = Number(this.el.reminderLead.value); this.refresh(); });
    this.el.book.addEventListener("click", () => void model.book());
    this.refresh();
  }

  private refresh(): void {
    const m = this.model;
    this.el.title.textContent = m.title;
    fillSelect(this.el.practitioner, m.practitioners.map((p) => [p.id, p.name]), m.selectedPractitionerId);
    fillSelect(this.el.slot, m.slotLabels.map((label, i) => [String(i), label]), m.selectedSlotIndex === null ? null : String(m.selectedSlotIndex));
    this.el.reminder.checked = m.sendReminder;
    fillSelect(this.el.reminderLead, m.reminderOptions.map((o) => [String(o.minutes), o.label]), String(m.reminderMinutesBefore));
    this.el.reminderLead.disabled = !m.isReminderPickerEnabled;
    this.el.warning.textContent = m.phoneWarning ?? "";
    this.el.message.textContent = m.message ?? "";
    this.el.book.disabled = !m.canBook;
  }
}

function fillSelect(select: HTMLSelectElement, options: Array<[string, string]>, selected: string | null): void {
  select.replaceChildren(new Option("Choose...", ""), ...options.map(([value, label]) => new Option(label, value)));
  select.value = selected ?? "";
}
```

tests presentation model की properties सीधे पढ़ते हैं; कोई view शामिल नहीं।

```typescript
const fixedNow = new Date("2026-03-02T09:00:00");
const service: SchedulingService = {
  practitioners: async () => [{ id: "p1", name: "Dr. Okafor" }],
  freeSlots: async () => [{ start: new Date("2026-03-02T11:00:00"), minutes: 30 }],
  book: async () => ({ confirmation: "C-42" }),
};
const pmUnderTest = new BookingPresentationModel(service, { id: "pt9", name: "Sam Lee", phone: null }, fixedNow, () => fixedNow);
await pmUnderTest.load();
await pmUnderTest.selectPractitioner("p1");
pmUnderTest.selectSlot(0);
pmUnderTest.sendReminder = true;
console.assert(pmUnderTest.title === "Book with Dr. Okafor");
console.assert(pmUnderTest.reminderOptions.every((o) => o.minutes < 120)); // 24-hour option filtered out
console.assert(!pmUnderTest.canBook && pmUnderTest.phoneWarning !== null);
```

## कब उपयोग करें

- एक screen में समृद्ध, परस्पर-निर्भर state (सक्षमता, filtering, व्युत्पन्न labels) है जिसे आप एक उपयोगकर्ता interface के बिना परखना चाहते हैं।
- आप एक screen का एक view-स्वतंत्र प्रतिनिधित्व चाहते हैं जिसे कई views, या कई toolkits, साझा कर सकें।
- आपके platform में एक binding engine नहीं लेकिन आप पसंद करते हैं कि view state खींचे बजाय इसके कि एक presenter इसे धकेले।
- आप उपयोगकर्ता interface toolkits के बीच migrate कर रहे हैं और चाहते हैं कि screen तर्क स्थानांतरण से बचे।
- आप एक screen के बारे में एक अकेले state object के रूप में तर्क करना चाहते हैं, उदाहरण के लिए एक आधा-भरा form सहेजने और बहाल करने के लिए।

## कब उपयोग न करें

- आपके platform में data binding है: [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/) उपयोग करें, जो यह पैटर्न और platform का binder है।
- आपको हर widget अद्यतन पर पूर्ण नियंत्रण चाहिए, उदाहरण के लिए बदलावों को animate करने के लिए। [पैसिव व्यू](../पैसिव-व्यू/) एक presenter को ठीक तय करने देता है कि क्या बदलता है और कब।
- screen सरल है। एक presentation model जो तीन fields को एक-एक करके दर्पण करता है शुद्ध overhead है।
- आप अपरिवर्तनीय state से render करते हैं (Elm, reducers के साथ React)। [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/) परिवर्तनशील synchronization के बिना वही परखने योग्यता देता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सारी screen state और नियम एक सादी class में परखने योग्य हैं | binder के बिना हाथ से लिखा synchronization कोड |
| view पतला और toolkit-विशिष्ट है | domain डेटा को screen रूप में दोहराता है, जिसे ताज़ा रखना पड़ता है |
| कई views एक presentation model साझा कर सकते हैं | बड़ी screens के लिए “सब कुछ ताज़ा करें” धीमा हो सकता है |
| screen state सहेजना, बहाल करना, या निरीक्षण करना आसान | परिवर्तनशील साझा state views के बीच आकस्मिक युग्मन आमंत्रित करती है |
| MVP के विपरीत, अनुरक्षित करने के लिए कोई view interface नहीं | view में synchronization कोड स्वयं अपरीक्षित है |

केंद्रीय तनाव यह है कि synchronization कहाँ रहता है और इसकी कितनी लागत है। Presentation Model तर्क को view से बाहर ले जाकर परखने योग्य बनाता है, लेकिन फिर भी कुछ को presentation model और widgets के बीच state कॉपी करनी पड़ती है। binder के बिना, वह कोड view में बैठता है, अपरीक्षित। इसे यांत्रिक रखें (कोई शर्तें नहीं, बस “property को widget में कॉपी करें”) ताकि यह स्पष्ट रूप से सही हो, और जब तक profiling अन्यथा न कहे “सब कुछ ताज़ा करें” दृष्टिकोण को प्राथमिकता दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **screen को मॉडल करें, domain को नहीं।** `isReminderPickerEnabled` और `slotLabels` जैसी properties यहाँ हैं; booking नियम domain model में हैं।
- **व्युत्पन्न state के लिए computed properties उपयोग करें।** `canBook` जैसे getters sync से बाहर नहीं जा सकते क्योंकि उनकी हर पढ़ने पर गणना होती है।
- **push के बजाय pull को प्राथमिकता दें।** view को हर event के बाद presentation model से सब कुछ पूछने दें। asynchronous अद्यतनों के लिए एक मोटी “changed” सूचना पर्याप्त है।
- **asynchronous responses को संरक्षित करें।** `selectPractitioner` में पुराने-उत्तर की जाँच एक practitioner के slots को दूसरे के नीचे दिखने से रोकती है।
- **view का संदर्भ न लें।** Fowler synchronization कोड को presentation model में रखने के विकल्प की अनुमति देते हैं, लेकिन यह युग्मन वापस लाता है, इसलिए इसे एक अपवाद मानें।
- **समय और सर्विसें inject करें।** उदाहरण में `now` फ़ंक्शन समय-निर्भर नियमों को परखने योग्य बनाता है।

## ज्ञात उपयोग

- विज़ुअलवर्क्स Smalltalk का Application Model, Fowler के “GUI Architectures” में एक पूर्ववर्ती के रूप में वर्णित।
- जावा Swing के लिए JGoodies Binding, presentation models और value models के इर्द-गिर्द बना।
- डब्ल्यूपीएफ़, .NET MAUI, और Android Jetpack में Model-View-ViewModel, जो Presentation Model और एक binding engine है, जैसा John Gossman ने इसे प्रस्तुत करते समय वर्णित किया।

## संबंधित पैटर्न

- [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/): data binding प्रदान करने वाले platforms के लिए विशेषीकृत Presentation Model।
- [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/): वही तर्क view के बाहर रखता है, लेकिन presenter एक view interface के ज़रिए अद्यतन धकेलता है।
- [पैसिव व्यू](../पैसिव-व्यू/): synchronization पर विपरीत चुनाव: presenter यह सब करता है और view पूरी तरह निष्क्रिय है।
- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): पूर्वज, जहाँ views सीधे domain model का अवलोकन करते हैं और view state view में रहती है।
- [हम्बल ऑब्जेक्ट](../हम्बल-ऑब्जेक्ट/): testing रणनीति; कठिन-परख view को यांत्रिक कॉपी तक घटाया जाता है।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): presentation model asynchronous बदलावों की घोषणा कैसे कर सकता है।
- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): एक अलग प्रकार का “उपभोक्ता के लिए आकार दिया model”, screen व्यवहार के बजाय process सीमाओं के पार उपयोग किया जाता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “Presentation Model”, martinfowler.com, 2004। <https://martinfowler.com/eaaDev/PresentationModel.html>
- Martin Fowler, “GUI Architectures”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, “Separated Presentation”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/SeparatedPresentation.html>
- John Gossman, “Introduction to Model/View/ViewModel pattern for building WPF apps”, Microsoft blog, 2005। <https://learn.microsoft.com/en-us/archive/blogs/johngossman/introduction-to-modelviewviewmodel-pattern-for-building-wpf-apps>
- Josh Smith, “WPF Apps With The Model-View-ViewModel Design Pattern”, *MSDN Magazine*, फ़रवरी 2009। <https://learn.microsoft.com/en-us/archive/msdn-magazine/2009/february/patterns-wpf-apps-with-the-model-view-viewmodel-design-pattern>
- Martin Fowler, “Passive View”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/PassiveScreen.html>
- JGoodies। <https://www.jgoodies.com/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007, “Humble Object”। <http://xunitpatterns.com/Humble%20Object.html>
