---
title: कमांड
slug: कमांड
category: object-oriented-design
kind: pattern
summary: किसी रिक्वेस्ट को एक ऐसे ऑब्जेक्ट में बदलें जो उसे पूरा करने के लिए ज़रूरी सब कुछ साथ रखता है, ताकि आप उसे डेटा के किसी भी दूसरे टुकड़े की तरह कतार में रख सकें, लॉग कर सकें, रीट्राई कर सकें या पूर्ववत कर सकें।
aliases:
  - एक्शन
  - ट्रांज़ैक्शन
  - Action
  - Transaction
tags:
  - gof
  - behavioral
  - undo
  - decoupling
related:
  - मेमेंटो
  - कंपोज़िट
  - चेन-ऑफ़-रिस्पॉन्सिबिलिटी
  - स्ट्रैटेजी
  - कमांड-मैसेज
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - फ़ंक्शन-को-कमांड-से-बदलें
  - इवेंट-सोर्सिंग
---
# कमांड

## सारांश

कमांड एक रिक्वेस्ट को, जैसे “SKU A-100 की 12 इकाइयाँ गलियारे 3 से गलियारे 7 में ले जाएँ”, एक समान इंटरफ़ेस वाले ऑब्जेक्ट में लपेटता है, आमतौर पर `execute()` और अक्सर `undo()`। रिक्वेस्ट को ट्रिगर करने वाला कोड (एक बटन, एक शेड्यूलर, एक मैसेज कंज़्यूमर) केवल वह इंटरफ़ेस रखता है, और उसे पूरा करना जानने वाला कोड कमांड के भीतर रहता है। चूँकि रिक्वेस्ट अब एक वैल्यू है, आप उसे संग्रहीत कर सकते हैं, इधर-उधर पास कर सकते हैं, कतार में डाल सकते हैं, लॉग में लिख सकते हैं, दोबारा चला सकते हैं, या उलट सकते हैं।

## अन्य नाम

एक्शन (Action) और ट्रांज़ैक्शन (Transaction), दोनों [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) पुस्तक में सूचीबद्ध हैं। कई यूज़र इंटरफ़ेस टूलकिट मेनू और बटन से जुड़े कमांड के लिए “action” का उपयोग करते हैं। जब कमांड किसी बैकग्राउंड [जॉब कतार](https://en.wikipedia.org/wiki/Job_queue) से होकर जाते हैं, तो जॉब और टास्क सामान्य नाम हैं।

## उद्देश्य

किसी रिक्वेस्ट को एक ऑब्जेक्ट के रूप में समाहित करना, जिससे आप क्लाइंट को अलग-अलग रिक्वेस्ट से पैरामीटराइज़ कर सकें, रिक्वेस्ट को कतार में रख या लॉग कर सकें, और पूर्ववत करने योग्य ऑपरेशन का समर्थन कर सकें। यह लगभग शब्दशः GoF का उद्देश्य है, और इसके तीनों उपवाक्यों में से हर एक इस पैटर्न का उपयोग करने का एक अलग कारण बताता है।

## समस्या

उस बैक-ऑफ़िस टूल पर विचार करें जिसका उपयोग एक वेयरहाउस टीम इन्वेंटरी सुधारने के लिए करती है। स्टाफ़ पैलेट प्राप्त करता है, स्थानों के बीच स्टॉक स्थानांतरित करता है, और क्षतिग्रस्त सामान को बट्टे खाते में डालता है। हर कार्रवाई कुछ पंक्तियाँ हैं जो इन्वेंटरी मॉडल को कॉल करती हैं, और पहले संस्करण ने उन्हें सीधे स्क्रीन के इवेंट हैंडलर में जोड़ दिया।

फिर रिक्वेस्ट का ढेर लग गया:

- स्टाफ़ से मात्राएँ गलत टाइप हो जाती हैं, इसलिए वे कई चरणों तक **पूर्ववत (undo)** और **पुनः करें (redo)** चाहते हैं।
- ऑडिटर हर समायोजन का एक **लॉग** चाहते हैं, क्रम में, यह बताते हुए कि किसने किया और क्यों।
- एक साइकिल काउंट से दो सौ समायोजन हो सकते हैं जिन्हें **एक बैच के रूप में लागू** किया जाना चाहिए, और अगर एक विफल हो तो सभी को साथ में वापस लिया जाना चाहिए।
- बड़े स्थानांतरण को ब्राउज़र सत्र में नहीं, बल्कि **कतार में रखकर** एक वर्कर प्रोसेस द्वारा रात भर चलाया जाना चाहिए।
- वही “स्थानांतरण” ऑपरेशन एक बटन, एक कीबोर्ड शॉर्टकट, एक बारकोड स्कैनर और एक इम्पोर्ट स्क्रिप्ट से पहुँच योग्य होना चाहिए।

इवेंट हैंडलर में लॉजिक होने पर, इनमें से हर एक एक अलग पुनर्लेखन है। पूर्ववत करने के लिए यह याद रखना पड़ता है कि हर हैंडलर ने क्या किया, जिसका मतलब है कि हर हैंडलर में अपना हिसाब-किताब उग आता है। ऑडिट लॉग हैंडलर में बिखरा है और तालमेल से बाहर खिसकता जाता है। कतार के लिए वर्कर को स्क्रीन कोड कॉल करना पड़ता है, जो वह नहीं कर सकता। समस्या यह है कि रिक्वेस्ट केवल एक फ़ंक्शन कॉल के रूप में मौजूद है जो होती है और चली जाती है; पकड़कर रखने के लिए कुछ भी नहीं है।

## संदर्भ और प्रभावी कारक

- **कौन कार्रवाई ट्रिगर करता है और कौन उसे करता है, ये स्वतंत्र होने चाहिए।** एक टूलबार बटन को इन्वेंटरी स्थानों के बारे में नहीं जानना चाहिए।
- **कार्रवाइयों को उस पल से आगे जीवित रहना चाहिए जब उनकी रिक्वेस्ट की गई।** उन्हें कतार में रखा जाता है, शेड्यूल किया जाता है, रीट्राई किया जाता है, या क्रैश के बाद दोबारा चलाया जाता है।
- **कुछ कार्रवाइयाँ उलटने योग्य होनी चाहिए।** उलटने के लिए उस जानकारी की ज़रूरत होती है जो कार्रवाई चलने के समय सही थी।
- **कार्रवाइयाँ जुड़ती हैं।** समायोजनों के एक बैच को एक कार्रवाई की तरह व्यवहार करना चाहिए।
- **एकरूपता इन्फ्रास्ट्रक्चर की मदद करती है।** जब हर कार्रवाई का आकार एक जैसा हो तो लॉगिंग, मेट्रिक्स, अनुमति जाँच और रीट्राई आसान होते हैं।
- **औपचारिकता की एक लागत है।** जब एक सादी फ़ंक्शन कॉल काफ़ी हो, तब हर कार्रवाई के लिए एक क्लास बहुत सारा कोड है।

## समाधान

एक `execute` मेथड (और जब उलटना हो तब `undo`) वाला इंटरफ़ेस परिभाषित करें। हर प्रकार की रिक्वेस्ट के लिए, एक कंक्रीट कमांड क्लास लिखें जिसका कंस्ट्रक्टर रिसीवर (असली काम करने वाला ऑब्जेक्ट) और पैरामीटर को पकड़ता है। `execute` रिसीवर को कॉल करता है; `undo` निर्माण के समय या निष्पादन के दौरान पकड़ी गई स्टेट का उपयोग करके उसे उलटे ढंग से कॉल करता है। कार्रवाइयाँ ट्रिगर करने वाला कोड रिसीवर नहीं, कमांड रखता है।

प्रतिभागी हैं:

- **कमांड**: इंटरफ़ेस, जैसे `execute()`, `undo()` और एक विवरण वाला `InventoryCommand`।
- **कंक्रीट कमांड**: एक रिसीवर को एक कार्रवाई और उसके आर्गुमेंट से बाँधता है, जैसे `TransferStock`।
- **रिसीवर**: वह डोमेन ऑब्जेक्ट जो काम करना जानता है, जैसे `Inventory`।
- **इनवोकर**: कमांड से चलने को कहता है और उसे बाद के लिए रख सकता है, जैसे पूर्ववत और पुनः करने का समर्थन करने वाला एक `CommandHistory`, या एक कतार वर्कर।
- **क्लाइंट**: कंक्रीट कमांड बनाता है और उन्हें एक इनवोकर को सौंपता है।

एक कमांड अतिरिक्त संरचना वाले एक [कॉलबैक](https://en.wikipedia.org/wiki/Callback_(computer_programming)) के क़रीब है। फ़र्स्ट-क्लास फ़ंक्शन वाली भाषा में, एक [क्लोज़र](../क्लोज़र/) एक सरल कमांड की भूमिका निभा सकता है। पैटर्न तब अपनी उपयोगिता साबित करता है जब रिक्वेस्ट को “मुझे बाद में कॉल करो” से अधिक चाहिए: एक नाम, एक विपरीत, एक सीरियलाइज़्ड रूप, या इतिहास में एक जगह।

## संरचना

```mermaid
classDiagram
    class Client
    class CommandHistory {
        -done: InventoryCommand[]
        -undone: InventoryCommand[]
        +run(command)
        +undo() boolean
        +redo() boolean
    }
    class InventoryCommand {
        <<interface>>
        +description: string
        +execute()
        +undo()
    }
    class ReceiveStock
    class TransferStock
    class MacroCommand {
        -steps: InventoryCommand[]
    }
    class Inventory {
        +quantity(sku, location) number
        +adjust(sku, location, delta)
    }
    Client ..> ReceiveStock : creates
    Client ..> TransferStock : creates
    Client --> CommandHistory : submits
    CommandHistory o--> InventoryCommand
    InventoryCommand <|.. ReceiveStock
    InventoryCommand <|.. TransferStock
    InventoryCommand <|.. MacroCommand
    MacroCommand o--> InventoryCommand : steps
    ReceiveStock --> Inventory : receiver
    TransferStock --> Inventory : receiver
```

क्लाइंट `Inventory` रिसीवर से बँधे कमांड बनाता है और उन्हें `CommandHistory` इनवोकर को देता है। इनवोकर हर कमांड को चलाता है और उसे एक पूर्ववत स्टैक पर रखता है, यह जाने बिना कि कमांड क्या करता है। `MacroCommand` कमांड का एक [कंपोज़िट](../कंपोज़िट/) है, इसलिए एक बैच एक ही चरण में पूर्ववत होता है।

## उदाहरण

रिसीवर साधारण डोमेन कोड है। उसे नहीं पता कि कमांड मौजूद हैं:

```typescript
type Sku = string;
type Location = string;

class Inventory {
  private readonly onHand = new Map<string, number>();

  quantity(sku: Sku, location: Location): number {
    return this.onHand.get(`${sku}@${location}`) ?? 0;
  }

  adjust(sku: Sku, location: Location, delta: number): void {
    const next = this.quantity(sku, location) + delta;
    if (next < 0) throw new Error(`insufficient stock for ${sku} at ${location}`);
    this.onHand.set(`${sku}@${location}`, next);
  }
}
```

कमांड रिसीवर और अपने आर्गुमेंट को पकड़ते हैं, और जानते हैं कि स्वयं को कैसे उलटना है:

```typescript
interface InventoryCommand {
  readonly description: string;
  execute(): void;
  undo(): void;
}

class ReceiveStock implements InventoryCommand {
  constructor(
    private readonly inventory: Inventory,
    private readonly sku: Sku,
    private readonly location: Location,
    private readonly quantity: number,
  ) {}

  get description(): string {
    return `Receive ${this.quantity} x ${this.sku} at ${this.location}`;
  }
  execute(): void { this.inventory.adjust(this.sku, this.location, this.quantity); }
  undo(): void { this.inventory.adjust(this.sku, this.location, -this.quantity); }
}

class TransferStock implements InventoryCommand {
  constructor(
    private readonly inventory: Inventory,
    private readonly sku: Sku,
    private readonly from: Location,
    private readonly to: Location,
    private readonly quantity: number,
  ) {}

  get description(): string {
    return `Transfer ${this.quantity} x ${this.sku} from ${this.from} to ${this.to}`;
  }
  execute(): void {
    this.inventory.adjust(this.sku, this.from, -this.quantity);
    this.inventory.adjust(this.sku, this.to, this.quantity);
  }
  undo(): void {
    this.inventory.adjust(this.sku, this.to, -this.quantity);
    this.inventory.adjust(this.sku, this.from, this.quantity);
  }
}

class MacroCommand implements InventoryCommand {
  constructor(readonly description: string, private readonly steps: readonly InventoryCommand[]) {}

  execute(): void {
    const done: InventoryCommand[] = [];
    try {
      for (const step of this.steps) {
        step.execute();
        done.push(step);
      }
    } catch (error) {
      for (const step of done.reverse()) step.undo(); // all or nothing
      throw error;
    }
  }

  undo(): void {
    for (const step of [...this.steps].reverse()) step.undo();
  }
}
```

इनवोकर इतिहास और ऑडिट ट्रेल का मालिक है। वह हर कमांड के साथ एक जैसा व्यवहार करता है:

```typescript
class CommandHistory {
  private readonly done: InventoryCommand[] = [];
  private readonly undone: InventoryCommand[] = [];

  constructor(private readonly audit: (entry: string) => void) {}

  run(command: InventoryCommand): void {
    command.execute();
    this.done.push(command);
    this.undone.length = 0; // a new action invalidates the redo stack
    this.audit(`do: ${command.description}`);
  }

  undo(): boolean {
    const command = this.done.pop();
    if (!command) return false;
    command.undo();
    this.undone.push(command);
    this.audit(`undo: ${command.description}`);
    return true;
  }

  redo(): boolean {
    const command = this.undone.pop();
    if (!command) return false;
    command.execute();
    this.done.push(command);
    this.audit(`redo: ${command.description}`);
    return true;
  }
}
```

उपयोग वेयरहाउस क्लर्क ने जो किया उसकी एक स्क्रिप्ट जैसा पढ़ा जाता है:

```typescript
const inventory = new Inventory();
const history = new CommandHistory((entry) => console.log(new Date().toISOString(), entry));

history.run(new ReceiveStock(inventory, "A-100", "dock", 40));
history.run(new TransferStock(inventory, "A-100", "dock", "aisle-3", 12));
inventory.quantity("A-100", "aisle-3"); // 12

history.undo(); // the transfer is reversed
inventory.quantity("A-100", "dock");    // 40

history.run(new MacroCommand("Cycle count 2026-12-01", [
  new TransferStock(inventory, "A-100", "dock", "aisle-3", 10),
  new TransferStock(inventory, "A-100", "dock", "aisle-7", 10),
]));
history.undo(); // both transfers reversed in one step
```

किसी वर्कर प्रोसेस के लिए कमांड को कतार में रखने के लिए, आप `Inventory` के जीवित रेफ़रेंस वाला क्लास इंस्टेंस नहीं भेज सकते। इसके बजाय, कमांड का एक सादा डेटा रूप भेजें और दूसरी ओर उसे फिर से बनाएँ। एक डिस्क्रिमिनेटेड यूनियन दोनों पक्षों को ईमानदार रखता है:

```typescript
type InventoryCommandData =
  | { type: "receive"; sku: Sku; location: Location; quantity: number }
  | { type: "transfer"; sku: Sku; from: Location; to: Location; quantity: number };

function hydrate(data: InventoryCommandData, inventory: Inventory): InventoryCommand {
  switch (data.type) {
    case "receive":
      return new ReceiveStock(inventory, data.sku, data.location, data.quantity);
    case "transfer":
      return new TransferStock(inventory, data.sku, data.from, data.to, data.quantity);
  }
}

// Producer: JSON.stringify({ type: "transfer", sku: "A-100", from: "dock", to: "aisle-9", quantity: 300 })
// Worker:   history.run(hydrate(JSON.parse(body) as InventoryCommandData, inventory));
```

जब किसी कमांड को पूर्ववत, नाम या सीरियलाइज़ेशन की ज़रूरत न हो, तो एक फ़ंक्शन काफ़ी है। `setTimeout(() => sendReminder(orderId), 60_000)` अपने सबसे छोटे रूप में कमांड पैटर्न है।

## कब उपयोग करें

- आपको पूर्ववत और पुनः करना चाहिए, और कार्रवाइयाँ अपना विपरीत स्वयं बता सकती हैं (या जो बहाल करना है उसे पकड़ सकती हैं, शायद एक [मेमेंटो](../मेमेंटो/) के साथ)।
- रिक्वेस्ट को कतार में रखना, शेड्यूल करना, रीट्राई करना, या उन्हें बनाने वाली प्रोसेस से अलग किसी प्रोसेस द्वारा निष्पादित करना है।
- आप हर स्टेट-बदलने वाली कार्रवाई का एक ऑडिट लॉग या दोबारा चलाने योग्य रिकॉर्ड चाहते हैं।
- एक ही कार्रवाई कई जगहों (मेनू, शॉर्टकट, कमांड पैलेट, API) से ट्रिगर होती है, और आप अनुमति जाँचों के एक सेट के साथ एक परिभाषा चाहते हैं।
- कई कार्रवाइयों को एक इकाई के रूप में चलना चाहिए, एक के विफल होने पर रोलबैक के साथ (एक मैक्रो या बैच)।
- कई लोकल वेरिएबल वाले एक लंबे फ़ंक्शन को तोड़ना कठिन है; उसे एक कमांड ऑब्जेक्ट में बदलने से आपको छोटे मेथड में साझा करने के लिए फ़ील्ड मिलते हैं, जैसा [फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/) में है।

## कब उपयोग न करें

- कार्रवाई एक अकेली सीधी कॉल है जिसे टालने, दर्ज करने या उलटने की कोई ज़रूरत नहीं। मेथड को कॉल करना अधिक स्पष्ट है।
- आप उत्तर की गणना करने वाले एल्गोरिद्म में से चुनना चाहते हैं। वह [स्ट्रैटेजी](../स्ट्रैटेजी/) है; एक कमांड एक कार्रवाई करता है, एक स्ट्रैटेजी एक विविधता की गणना करती है।
- आपको यह दर्ज करना है कि क्या हुआ, यह नहीं कि क्या करना है। तथ्य इवेंट होते हैं; [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) और डोमेन इवेंट देखें।
- पूर्ववत करने के लिए उन प्रभावों को उलटना पड़ेगा जो आपके नियंत्रण में नहीं, जैसे भेजे गए ईमेल या चार्ज किए गए कार्ड। वहाँ एक भोला `undo()` एक झूठ है; आपको क्षतिपूर्ति करने वाली कार्रवाइयाँ और एक अलग डिज़ाइन चाहिए।
- टीम के पास अंत में हर बटन के लिए एक क्लास होगी और कोई साझा इन्फ्रास्ट्रक्चर नहीं होगा जिसे लाभ हो। बिना लाभ की औपचारिकता [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| ट्रिगर (बटन, शेड्यूलर, कंज़्यूमर) को काम से अलग करता है | हर कार्रवाई के लिए एक क्लास (या फ़ैक्टरी) कई छोटे टाइप जोड़ती है |
| रिक्वेस्ट डेटा बन जाती हैं: संग्रहीत, लॉग, कतारबद्ध और दोबारा चलाने योग्य | पूर्ववत लॉजिक में सूक्ष्म गलती करना आसान है, विशेषकर न उलटने योग्य प्रभावों के लिए |
| पूर्ववत और पुनः करना एक सरल स्टैक से निकल आते हैं | जीवित रेफ़रेंस रखने वाले कमांड सीरियलाइज़ नहीं हो सकते; आपको एक अलग डेटा रूप चाहिए |
| एकरूप इंटरफ़ेस क्रॉस-कटिंग सरोकारों को एक बार जोड़ना आसान बनाता है | इनडायरेक्शन यह छिपा देता है कि कोई बटन वास्तव में क्या करता है, एक हाइड्रेटर या रजिस्ट्री के पीछे |
| बैच स्वाभाविक रूप से मैक्रो कमांड के रूप में जुड़ते हैं | इतिहास स्टैक रेफ़रेंस रखते हैं और बड़े ऑब्जेक्ट ग्राफ़ को मेमोरी में अटका सकते हैं |

केंद्रीय तनाव किसी कार्रवाई को एक कॉल मानने और उसे एक चीज़ मानने के बीच है। एक कॉल सीधी और सस्ती है; एक चीज़ संग्रहीत, निरीक्षित और उलटी जा सकती है, लेकिन अब हर कार्रवाई को एक क्लास, एक नाम, कभी-कभी एक विपरीत, और अक्सर एक सीरियलाइज़्ड रूप चाहिए। कमांड का उपयोग वहाँ करें जहाँ इनमें से कम से कम एक क्षमता की वास्तव में ज़रूरत हो, और बाकी हर जगह सादी कॉल रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **तय करें कि पूर्ववत कैसे काम करता है।** या तो कमांड अपने विपरीत की गणना करता है (डेल्टा को उलटना) या निष्पादन से पहले रिसीवर की पिछली स्टेट पकड़ता है और उसे बहाल करता है। पहला सस्ता और सटीक है; दूसरा जटिल बदलावों के लिए सरल है और वहीं मेमेंटो आता है।
- **पूर्ववत को जो चाहिए उसे निष्पादन के समय पकड़ें।** एक “क़ीमत सेट करें” कमांड को पुरानी क़ीमत तब याद रखनी चाहिए जब वह चलता है, न कि जब वह बनाया जाता है, क्योंकि बीच में दूसरे कमांड चल चुके हो सकते हैं।
- **नई कार्रवाइयों पर पुनः करने वाला स्टैक साफ़ करें।** यह भूलने से पुनः करना किसी कमांड को ऐसी स्टेट पर लागू कर देता है जिसके लिए वह कभी बना ही नहीं था।
- **इतिहास को सीमित करें।** पूर्ववत स्टैक की एक सीमा तय करें या पुरानी प्रविष्टियाँ हटा दें; अन्यथा लंबे सत्र बिना सीमा के बढ़ते जाते हैं।
- **डेटा रूप को व्यवहार से अलग करें।** सादे डेटा को कतार में रखें और संग्रहीत करें, फिर उपभोग करने वाली ओर कमांड को हाइड्रेट करें। डेटा फ़ॉर्मेट का संस्करण रखें, क्योंकि कतारबद्ध कमांड डिप्लॉयमेंट से अधिक जीते हैं।
- **कतारबद्ध कमांड को आइडेम्पोटेंट बनाएँ।** वर्कर रीट्राई करते हैं। एक ID वाला कमांड, जिसे संसाधित ID के स्टोर के विरुद्ध जाँचा जाता है, दो बार चलाने के लिए सुरक्षित है ([आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) देखें)।
- **कमांड-क्वेरी पृथक्करण से भ्रमित न करें।** [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/) उन मेथड के बारे में एक सिद्धांत है जो या तो स्टेट बदलते हैं या डेटा लौटाते हैं। यह इस पैटर्न के साथ एक शब्द साझा करता है और बहुत कम कुछ और। [CQRS](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) उस सिद्धांत पर बनता है, और उसके “कमांड” अक्सर इसी पैटर्न से लागू किए जाते हैं।

## ज्ञात उपयोग

- Java Swing मेनू और टूलबार कमांड के लिए एक `Action` इंटरफ़ेस परिभाषित करता है, और उसका `javax.swing.undo` पैकेज पूर्ववत स्टैक के लिए `UndoableEdit` और `UndoManager` देता है।
- Visual Studio Code लगभग हर सुविधा को एक नामित कमांड के रूप में उपलब्ध कराता है, जो `commands.registerCommand` से रजिस्टर होता है और कमांड पैलेट, कीबाइंडिंग या दूसरे एक्सटेंशन से कॉल किया जाता है।
- किसी `ExecutorService` को सौंपे गए Java के `Runnable` और `Callable` एक थ्रेड पूल द्वारा निष्पादित कमांड हैं।
- Sidekiq (Ruby) और Celery (Python) जैसे बैकग्राउंड जॉब सिस्टम किसी जॉब का प्रकार और आर्गुमेंट एक कतार में संग्रहीत करते हैं और एक वर्कर में जॉब को फिर से बनाते हैं, जो ऊपर दिखाया गया सीरियलाइज़्ड-कमांड रूप है।
- GNU Emacs हर की को एक नामित इंटरैक्टिव कमांड से बाँधता है और दोहराए जा सकने वाले जटिल कमांड का इतिहास रखता है।
- Design Patterns पुस्तक InterViews और ET++ टूलकिट में मेनू आइटम और Unidraw ड्रॉइंग फ़्रेमवर्क के पूर्ववत करने योग्य कमांड का हवाला देती है।

## संबंधित पैटर्न

- [मेमेंटो](../मेमेंटो/): एक कमांड निष्पादन से पहले रिसीवर की स्टेट का एक मेमेंटो संग्रहीत कर सकता है, फिर पूर्ववत करने पर उसे बहाल कर सकता है।
- [कंपोज़िट](../कंपोज़िट/): मैक्रो कमांड कमांड के कंपोज़िट हैं और एक के रूप में निष्पादित या पूर्ववत होते हैं।
- [चेन ऑफ़ रिस्पॉन्सिबिलिटी](../चेन-ऑफ़-रिस्पॉन्सिबिलिटी/): कमांड ऑब्जेक्ट हैंडलर की श्रृंखला में आगे बढ़ाने के लिए एक स्वाभाविक पेलोड हैं।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): यह भी व्यवहार को एक ऑब्जेक्ट में लपेटती है, लेकिन यह चुनने के लिए कि किसी चीज़ की गणना कैसे हो, कार्रवाई की रिक्वेस्ट को दर्शाने के लिए नहीं।
- [कमांड मैसेज](../कमांड-मैसेज/): कमांड का मैसेजिंग रूप, जो किसी दूसरे सिस्टम में व्यवहार चलाने के लिए एक चैनल पर भेजा जाता है।
- [CQRS](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): लिखने वाली ओर के कमांड को पढ़ने वाली ओर की क्वेरी से अलग करता है, अक्सर कमांड ऑब्जेक्ट और हैंडलर के साथ।
- [फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/): वह रीफ़ैक्टरिंग जो किसी फ़ंक्शन को एक कमांड ऑब्जेक्ट में बदलती है।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): बदलाव के रिकॉर्ड के रूप में स्वयं कमांड के बजाय कमांड से उत्पन्न इवेंट संग्रहीत करता है।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Command की मूल कैटलॉग प्रविष्टि।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। अध्याय 6 कमांड का उपयोग करके पूर्ववत सुविधा वाला एक रिमोट कंट्रोल बनाता है।
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad और Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996। Command Processor पैटर्न एक ऐसा कंपोनेंट जोड़ता है जो कमांड ऑब्जेक्ट, इतिहास और पूर्ववत को प्रबंधित करता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Replace Function with Command” और उसका विपरीत देखें। <https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Replace Conditional Dispatcher with Command” देखें।
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014। “Command” अध्याय इनपुट मैपिंग, पूर्ववत और दोबारा चलाने को कवर करता है। <https://gameprogrammingpatterns.com/command.html>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। “Command Message” देखें। <https://www.enterpriseintegrationpatterns.com/>
- Refactoring.Guru, “Command”। <https://refactoring.guru/design-patterns/command>
- Wikipedia, “Command pattern”। <https://en.wikipedia.org/wiki/Command_pattern>
