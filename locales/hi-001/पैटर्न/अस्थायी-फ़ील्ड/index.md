---
title: अस्थायी फ़ील्ड
slug: अस्थायी-फ़ील्ड
category: code-smells
kind: code-smell
summary: एक field जो केवल कुछ समय के लिए एक अर्थपूर्ण मान रखता है, जैसे एक algorithm के दौरान या एक स्थिति में, पाठकों को यह अनुमान लगाने के लिए छोड़ते हुए कि इस पर कब भरोसा किया जा सकता है।
aliases:
  - अस्थायी फ़ील्ड
  - टेम्पररी फ़ील्ड
  - Temporary Field
tags:
  - refactoring
  - object-oriented-design
  - state
  - class-design
related:
  - क्लास-निकालें
  - फ़ंक्शन-को-कमांड-से-बदलें
  - स्पेशल-केस-लाएँ
  - अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें
  - बड़ी-क्लास
  - लंबी-पैरामीटर-सूची
  - नल-ऑब्जेक्ट
  - परिवर्तनशील-डेटा
---
# अस्थायी फ़ील्ड

## सारांश

एक Temporary Field एक instance field है जो केवल कुछ परिस्थितियों में set होता है और बाक़ी समय ख़ाली, बासी, या अर्थहीन होता है। आप उम्मीद करते हैं कि एक object को अपने सभी fields की ज़रूरत है; जब उनमें से कुछ केवल एक method call के दौरान, या केवल तब मायने रखते हैं जब object एक विशेष स्थिति में है, पाठकों को पता लगाना पड़ता है कि field कब मान्य है, और type सिस्टम उनकी मदद नहीं कर सकता। Martin Fowler और Kent Beck *Refactoring* में smell का वर्णन करते हैं और अनाथ fields को अपना एक घर देने की सिफ़ारिश करते हैं, आमतौर पर एक नई class जिसके fields हमेशा मान्य हैं।

## लक्षण

- वैकल्पिक (`field?: T`) घोषित या `null`, ख़ाली arrays, या sentinel मानों पर initialize किए fields, फिर एक method की शुरुआत में भरे और हर दूसरे method द्वारा अनदेखे।
- private helpers में बिखरे non-null assertions (`this.currentPosition!`) या रक्षात्मक `if (!this.x) throw` जाँचें।
- “केवल `planRoute()` के दौरान मान्य” या “जब स्थिति delivered हो तब set” जैसी एक टिप्पणी।
- एक public method जो कई fields reset करके शुरू होता है, क्योंकि पिछली call ने उन्हें गंदा छोड़ा।
- वैकल्पिक fields के समूह जो एक status flag पर निर्भर करते हुए सब मौजूद या सब अनुपस्थित हैं।
- methods जो इस पर निर्भर करते हुए अलग परिणाम उत्पन्न करते हैं कि क्या कोई अन्य method पहले call किया गया।

## यह नुकसानदेह क्यों है

**object अपने आकार के बारे में झूठ बोलता है।** एक field घोषणा वादा करती है कि मान object की स्थिति का हिस्सा है। एक temporary field उस वादे को तोड़ता है। `DispatchService` देखने वाला एक पाठक `route` और `currentPosition` देखता है और उचित रूप से मानता है कि वे सर्विस का वर्णन करते हैं। वे प्रगति में एक call का वर्णन करते हैं।

**यह invariants को कमज़ोर करता है।** एक [class invariant](https://en.wikipedia.org/wiki/Class_invariant) एक शर्त है जो एक object के लिए उसके पूरे जीवन में सही रहती है। temporary fields सरल invariants को बताना असंभव बनाते हैं: “`currentPosition` set है” केवल एक method की दो पंक्तियों के बीच सही है। हर helper को या तो भरोसा करना होगा कि इसे सही क्षण पर call किया गया या फिर से जाँचना होगा।

**यह type checker को विफल करता है।** TypeScript में, एक field जो कभी-कभी undefined है उसे वैकल्पिक के रूप में type किया जाना चाहिए, इसलिए हर read को एक जाँच या एक assertion चाहिए। assertions वे दावे हैं जिन्हें compiler सत्यापित नहीं कर सकता; जब कोई एक नए स्थान से एक helper call करता है, दावा चुपचाप झूठा हो जाता है।

**यह reentrancy और concurrency में टूटता है।** अगर algorithm asynchronous हो जाता है (मान लीजिए, यह एक travel-time API की प्रतीक्षा शुरू करता है), तो एक ही instance पर दो ओवरलैपिंग calls एक दूसरे के temporary fields को overwrite करेंगी। एक web server में साझा services ठीक वे objects हैं जो ओवरलैपिंग calls प्राप्त करते हैं।

**यह एक लापता अवधारणा छिपाता है।** एक साथ यात्रा करने वाले fields आमतौर पर किसी नाम वाली चीज़ के होते हैं: बनाया जा रहा एक route, एक delivery record, एक payment प्रयास। उन्हें एक host class पर बिखरा छोड़ना उस अवधारणा को अदृश्य रखता है और host को [बड़ी क्लास](../बड़ी-क्लास/) की ओर धकेलता है।

## कारण

- **एक लंबी parameter सूची से बचना।** एक जटिल algorithm को अपने helper methods के बीच कई मान साझा करने की ज़रूरत है। उन सभी को इधर-उधर पास करने के बजाय (एक [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/)), लेखक उन्हें fields में संग्रहीत करता है। Fowler इसे क्लासिक कारण के रूप में पहचानते हैं।
- **वैकल्पिक fields के साथ स्थितियों को model करना।** एक entity एक जीवनचक्र से गुज़रती है, और हर चरण data जोड़ता है। सबसे आसान बदलाव मौजूदा type पर एक और वैकल्पिक field है।
- **मध्य-गणना caching।** एक field एक मध्यवर्ती परिणाम रखता है “ताकि हम इसकी फिर से गणना न करें”, और कोई इसे विश्वसनीय रूप से साफ़ नहीं करता।
- **प्रक्रियात्मक कोड को classes में बदलना।** स्थानीय variables fields बन जाते हैं जब एक लंबे function को उन्हें स्वामित्व देने के लिए एक नया object प्रस्तुत किए बिना methods में विभाजित किया जाता है।

## उदाहरण

एक dispatch सर्विस एक सरल nearest-neighbor heuristic के साथ एक delivery van के route की योजना बनाती है। helpers के बीच स्थिति पास करने से बचने के लिए, लेखक ने fields का उपयोग किया।

```typescript
interface Position {
  lat: number;
  lng: number;
}

interface Stop extends Position {
  id: string;
  address: string;
}

interface Vehicle {
  id: string;
  depot: Position;
  capacity: number;
}

interface TravelTimeEstimator {
  minutes(from: Position, to: Position): number;
}

class DispatchService {
  // Only meaningful while planRoute() is running.
  private remaining: Stop[] = [];
  private route: Stop[] = [];
  private currentPosition?: Position;

  constructor(private readonly travel: TravelTimeEstimator) {}

  planRoute(vehicle: Vehicle, stops: Stop[]): Stop[] {
    this.remaining = [...stops];
    this.route = [];
    this.currentPosition = vehicle.depot;

    while (this.remaining.length > 0 && this.route.length < vehicle.capacity) {
      const next = this.nearestStop();
      this.route.push(next);
      this.remaining = this.remaining.filter((stop) => stop.id !== next.id);
      this.currentPosition = next;
    }
    return this.route;
  }

  private nearestStop(): Stop {
    const from = this.currentPosition!; // trust that planRoute set it
    return this.remaining.reduce((best, stop) =>
      this.travel.minutes(from, stop) < this.travel.minutes(from, best) ? stop : best,
    );
  }
}
```

class के चार fields में से तीन अस्थायी हैं। `DispatchService` संभवतः एक दीर्घजीवी singleton है, इसलिए `route` call से भी बच जाता है और reference द्वारा लौटाया जाता है: एक बाद की call उसी array को साफ़ और फिर से भरती है जिसे पिछला caller अभी भी पकड़े है।

सुधार [फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/) है, algorithms के लिए [क्लास निकालें](../क्लास-निकालें/) का एक variant: एक object बनाएँ जिसका पूरा जीवन एक route गणना है, ताकि हर field निर्माण से अंत तक मान्य हो।

```typescript
class NearestNeighborRoute {
  private readonly remaining: Map<string, Stop>;
  private readonly route: Stop[] = [];
  private position: Position;

  constructor(
    private readonly vehicle: Vehicle,
    stops: readonly Stop[],
    private readonly travel: TravelTimeEstimator,
  ) {
    this.remaining = new Map(stops.map((stop) => [stop.id, stop]));
    this.position = vehicle.depot;
  }

  build(): Stop[] {
    while (this.remaining.size > 0 && this.route.length < this.vehicle.capacity) {
      const next = this.nearestStop();
      this.route.push(next);
      this.remaining.delete(next.id);
      this.position = next;
    }
    return this.route;
  }

  private nearestStop(): Stop {
    let best: Stop | undefined;
    let bestMinutes = Infinity;
    for (const stop of this.remaining.values()) {
      const minutes = this.travel.minutes(this.position, stop);
      if (minutes < bestMinutes) {
        best = stop;
        bestMinutes = minutes;
      }
    }
    if (!best) throw new Error("nearestStop called with no remaining stops");
    return best;
  }
}

class DispatchService {
  constructor(private readonly travel: TravelTimeEstimator) {}

  planRoute(vehicle: Vehicle, stops: readonly Stop[]): Stop[] {
    return new NearestNeighborRoute(vehicle, stops, this.travel).build();
  }
}

// Usage
declare const travelTimes: TravelTimeEstimator;
declare const van: Vehicle;
declare const todaysStops: Stop[];

const dispatch = new DispatchService(travelTimes);
const route = dispatch.planRoute(van, todaysStops);
console.log(route.map((stop) => stop.address).join(" -> "));
```

`DispatchService` अब अपनी निर्भरता के अलावा stateless है, इसलिए समवर्ती calls सुरक्षित हैं, और `position` को किसी assertion की ज़रूरत नहीं क्योंकि constructor हमेशा इसे set करता है।

smell का दूसरा सामान्य रूप एक entity पर स्थिति-निर्भर fields है। एक shipment record अपने जीवनचक्र से गुज़रते हुए वैकल्पिक fields उगाता है:

```typescript
interface ShipmentRecord {
  id: string;
  status: "pending" | "in_transit" | "delivered";
  carrierTrackingId?: string; // set once in transit
  deliveredAt?: Date;         // set once delivered
  signedBy?: string;          // set once delivered
}
```

कुछ भी एक `"pending"` shipment को एक `signedBy` मान ले जाने से, या एक `"delivered"` वाले को इसकी कमी से नहीं रोकता। एक [tagged union](https://en.wikipedia.org/wiki/Tagged_union) हर field को ठीक तब मौजूद बनाता है जब यह अर्थपूर्ण है:

```typescript
type Shipment =
  | { id: string; status: "pending" }
  | { id: string; status: "in_transit"; carrierTrackingId: string }
  | { id: string; status: "delivered"; carrierTrackingId: string; deliveredAt: Date; signedBy: string };

function describeShipment(shipment: Shipment): string {
  switch (shipment.status) {
    case "pending":
      return "Awaiting pickup";
    case "in_transit":
      return `In transit, tracking ${shipment.carrierTrackingId}`;
    case "delivered":
      return `Delivered ${shipment.deliveredAt.toLocaleDateString("en-US")}, signed by ${shipment.signedBy}`;
  }
}
```

compiler अब हर branch में type को संकीर्ण करता है, इसलिए कोई field कभी नहीं पढ़ा जाता जब यह लापता हो सकता है।

## मददगार रीफ़ैक्टरिंग

- [क्लास निकालें](../क्लास-निकालें/): temporary fields, और उनका उपयोग करने वाले methods, को अपनी एक class दें जिसके instances हमेशा पूरी तरह initialize हों।
- [फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/): जब fields एक algorithm की सेवा के लिए मौजूद हैं, तो algorithm को एक command object में बदलें जो एक run के लिए जीता है।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): class निकालने के बाद, fields को छूने वाले हर method को उसमें ले जाएँ।
- [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/): जब कोड इस पर branch करता है कि क्या fields set हैं, तो हर जगह ख़ाली मानों की जाँच के बजाय “set नहीं” स्थिति के लिए एक special-case object प्रदान करें।
- [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/): स्थिति-निर्भर fields के लिए, हर स्थिति को अपने variant के रूप में model करें ताकि अमान्य संयोजन न बनाए जा सकें।

## कब उपयोग करें

एक temporary field सहना उचित है जब:

- यह एक आलसी रूप से गणना किया कैश है जो पढ़े जाने पर हमेशा मान्य है, क्योंकि एक अकेला निजी गेटर इसे पहली पहुँच पर भरता है। यह [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/) है, एक अस्थायी फ़ील्ड नहीं।
- ऑब्जेक्ट एक अल्पकालिक, निजी सहायक है जो पहले से ठीक एक ऑपरेशन के लिए जीता है, इसलिए “अस्थायी” और “जीवनकाल” मेल खाते हैं।
- एक फ़्रेमवर्क को एक जीवनचक्र मेथड में फ़ील्ड असाइन करने की आवश्यकता है (उदाहरण के लिए, एक यूआई कंपोनेंट का माउंट कॉलबैक) और फ़्रेमवर्क क्रम की गारंटी देता है।
- प्रोफ़ाइलिंग दिखाती है कि प्रति कॉल एक कमांड ऑब्जेक्ट आवंटित करना एक गर्म लूप में मायने रखता है, जो व्यवहार में दुर्लभ है।

## कब उपयोग न करें

smell को सहने के बजाय ठीक करें जब:

- host object साझा या दीर्घजीवी है, जैसे एक सर्विस, controller, या repository जो ओवरलैपिंग calls प्राप्त कर सकती है।
- helper methods को fields पढ़ने के लिए non-null assertions या रक्षात्मक जाँचें चाहिए।
- पिछली call द्वारा छोड़े बासी मानों से bugs दिखे हैं।
- कई वैकल्पिक fields एक status flag पर निर्भर हैं, इसलिए अमान्य संयोजन संभव हैं।
- fields एक सुसंगत समूह बनाते हैं जिसे आप नाम दे सकते हैं, जिसका मतलब है कि एक लापता class निकाले जाने की प्रतीक्षा कर रही है।

## संबंधित पैटर्न

- [क्लास निकालें](../क्लास-निकालें/) और [फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/): मुख्य इलाज।
- [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/): वह smell जिससे लेखक अक्सर temporary fields प्रस्तुत करके बचने का प्रयास करते हैं; एक command object दोनों को हल करता है।
- [अमान्य स्टेट को अभिव्यक्त न होने दें](../अमान्य-स्टेट-को-अभिव्यक्त-न-होने-दें/): स्थिति पर निर्भर fields के लिए type-संचालित सुधार।
- [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/) और [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/): “क्या यह field set है?” जाँचों को एक object से बदलें जो set न होने पर सही व्यवहार करता है।
- [बड़ी क्लास](../बड़ी-क्लास/): temporary fields एक सामान्य तरीका है जिससे एक class असंबंधित ज़िम्मेदारियाँ इकट्ठा करती है।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): temporary fields परिवर्तनशील स्थिति हैं जिनकी वैधता timing पर निर्भर करती है।
- [डेटा क्लम्प्स](../डेटा-क्लम्प्स/): temporary fields जो हमेशा एक साथ दिखते हैं अक्सर भेष में एक गुच्छा होते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Extract Class”, Refactoring catalog। <https://refactoring.com/catalog/extractClass.html>
- Martin Fowler, “Introduce Special Case”, Refactoring catalog। <https://refactoring.com/catalog/introduceSpecialCase.html>
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997। Method Object pattern का वर्णन करता है, साझा temporaries वाले एक method को एक object में बदलने का पहले का नाम।
- Yaron Minsky, “Effective ML Revisited”, Jane Street Tech Blog, 2011। “make illegal states unrepresentable” की सलाह को लोकप्रिय बनाया।
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। जीवनचक्र स्थितियों को वैकल्पिक fields के बजाय अलग types के रूप में model करता है।
- Mika Mäntylä, Jari Vanhanen, और Casper Lassenius, “A Taxonomy and an Initial Empirical Study of Bad Smells in Code”, Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003।
- Wikipedia, “Class invariant”। <https://en.wikipedia.org/wiki/Class_invariant>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
