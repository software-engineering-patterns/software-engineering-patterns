---
title: लंबा फ़ंक्शन
slug: लंबा-फ़ंक्शन
category: code-smells
kind: code-smell
summary: एक function जो इतनी सारी चीज़ें, विवरण के इतने सारे स्तरों पर करता है, कि आप हर पंक्ति पढ़े बिना नहीं देख सकते कि यह क्या करता है।
aliases:
  - लंबा फ़ंक्शन
  - लंबी मेथड
  - Long Function
  - Long Method
tags:
  - readability
  - refactoring
  - maintainability
  - complexity
related:
  - फ़ंक्शन-निकालें
  - चरण-को-विभाजित-करें
  - कंडीशनल-को-विघटित-करें
  - टेम्प-को-क्वेरी-से-बदलें
  - फ़ंक्शन-को-कमांड-से-बदलें
  - बड़ी-क्लास
  - एरो-कोड
  - कंडीशनल-जटिलता
---
# लंबा फ़ंक्शन

## सारांश

एक Long Function कई चरणों, निर्णयों, और विवरण के स्तरों को एक body में ठूँसता है। यह जानने के लिए कि यह क्या करता है, आपको इसे पूरा पढ़ना होगा; एक चरण बदलने के लिए, आपको समझना होगा कि यह साझा स्थानीय variables के ज़रिए दूसरों के साथ कैसे अंतःक्रिया करता है। *Refactoring* के पहले संस्करण ने इस smell को “Long Method” कहा; दूसरे संस्करण ने किसी भी callable को कवर करने के लिए इसका नाम “Long Function” रखा। Fowler की सलाह “functions को N पंक्तियों से कम रखें” नहीं बल्कि “इरादे को implementation से अलग करें” है: जब भी आपको यह समझाने की ज़रूरत महसूस हो कि एक block क्या करता है, उस block को स्पष्टीकरण के नाम वाले एक function में रखें।

## लक्षण

- पूरा function देखने के लिए आपको scroll करना पड़ता है, या इसमें navigate करने के लिए आप अपने editor में क्षेत्रों को collapse करते हैं।
- टिप्पणियाँ खंड शीर्षकों की तरह काम करती हैं: `// validate`, `// compute totals`, `// send email`।
- कई स्थानीय variables शीर्ष पर घोषित किए जाते हैं और पूरे में फिर से असाइन किए जाते हैं।
- conditionals और loops का गहरा nesting, अक्सर शुरुआती `continue` और `break` कथनों के साथ।
- function का नाम अस्पष्ट है (`process`, `handle`, `run`) क्योंकि कोई सटीक नाम वह सब कवर नहीं कर सकता जो यह करता है।
- function के परीक्षणों को विस्तृत setup और कई मामलों की ज़रूरत है, और फिर भी branches छूट जाती हैं।
- merge conflicts इस function में इकट्ठा होते हैं, क्योंकि हर feature इसे छूता है।
- linters शिकायत करते हैं: उच्च [cyclomatic complexity](https://en.wikipedia.org/wiki/Cyclomatic_complexity), या ESLint के `max-lines-per-function` और `complexity` जैसे नियम ट्रिगर होते हैं।

## यह नुकसानदेह क्यों है

लंबाई स्वयं एक प्रतिनिधि है। जो नुकसान पहुँचाता है वह है जो लंबाई आमतौर पर अपने साथ लाती है।

- **अमूर्तन के मिश्रित स्तर।** function लगातार पंक्तियों में “order के लिए stock आरक्षित करें” और “पंक्ति 3 के लिए SQL string बनाएँ” के बीच चलता है। आपके दिमाग़ को लगातार zoom बदलना पड़ता है, और आप समग्र कहानी खो देते हैं।
- **साझा परिवर्तनशील locals।** पंक्ति 12 पर असाइन, पंक्ति 40 पर संशोधित, और पंक्ति 85 पर पढ़ा गया एक variable function के तीन भागों के बीच एक अदृश्य निर्भरता है। आप दूसरों को trace किए बिना उनमें से किसी एक को सुरक्षित रूप से नहीं बदल सकते।
- **परीक्षण कठिन।** आप validation, inventory, payment, और email भी set up किए बिना pricing चरण का परीक्षण नहीं कर सकते। इसलिए लोग कम परीक्षण करते हैं, या केवल धीमे end-to-end paths के ज़रिए परीक्षण करते हैं।
- **पुन: उपयोग कठिन।** बीच में दबी tax गणना को कहीं और से call नहीं किया जा सकता, इसलिए इसे कॉपी किया जाता है ([डुप्लिकेट कोड](../डुप्लिकेट-कोड/) देखें)।
- **बदलाव चुंबक।** क्योंकि सब कुछ एक स्थान पर रहता है, हर बदलाव वहाँ जाता है, और function बढ़ता रहता है। लंबे functions शायद ही कभी अपने आप छोटे होते हैं।
- **ख़राब नाम।** छह काम करने वाले एक function का एक सटीक छोटा नाम नहीं हो सकता, इसलिए इसे एक अस्पष्ट नाम मिलता है ([रहस्यमय नाम](../रहस्यमय-नाम/))।

छोटे functions की भी एक लागत है: आपको उनकी परिभाषाओं पर कूदना होगा। अपने “FunctionLength” लेख में Fowler का तर्क है कि अच्छे नामों के साथ आपको शायद ही कभी ज़रूरत होती है, क्योंकि नाम आपको बताता है कि body क्या करती है। यह केवल तभी काम करता है जब नाम अच्छे हों।

## कारण

- **जोड़ना पुनर्गठन से आसान है।** एक नई आवश्यकता आती है; इसे रखने का सबसे आसान स्थान उस function में कुछ और पंक्तियाँ हैं जो पहले से प्रवाह संभालता है। दो साल तक दोहराएँ।
- **प्रक्रियात्मक आदतें।** ऊपर-से-नीचे script के रूप में लिखा कोड, जैसे एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) में, business नियमों की संख्या के साथ रैखिक रूप से बढ़ता है।
- **प्रदर्शन के बारे में चिंता।** कुछ developers overhead के डर से calls से बचते हैं। आधुनिक runtimes में, एक function call की लागत लगभग सभी business कोड के लिए नगण्य है।
- **चीज़ें तोड़ने का डर।** परीक्षणों के बिना, एक function निकालना जोखिम भरा लगता है, इसलिए लोग जो है उसमें जोड़ते हैं।
- **साझा स्थानीय स्थिति।** जब कई चरण वही locals पढ़ते और लिखते हैं, किसी भी चरण को निकालने का मतलब कई parameters पास करना है, जो इसे अकेला छोड़ने से बुरा लगता है। यह हल करने योग्य है (नीचे refactorings देखें), लेकिन यह एक वास्तविक बाधा है।

## उदाहरण

यहाँ एक छोटे e-commerce backend से एक order placement handler है। यह उद्योग मानकों के अनुसार चरम नहीं है, जो बिंदु है: इस तरह के functions हर जगह हैं।

```typescript
export async function placeOrder(req: PlaceOrderRequest, deps: Deps): Promise<PlaceOrderResult> {
  // validate
  if (req.lines.length === 0) return { ok: false, error: "Cart is empty" };
  for (const line of req.lines) {
    if (line.quantity <= 0 || !Number.isInteger(line.quantity)) {
      return { ok: false, error: "Invalid quantity for " + line.sku };
    }
  }
  const customer = await deps.customers.findById(req.customerId);
  if (!customer) return { ok: false, error: "Unknown customer" };

  // price
  let subtotal = 0;
  for (const line of req.lines) {
    const product = await deps.catalog.findBySku(line.sku);
    if (!product) return { ok: false, error: "Unknown product " + line.sku };
    let price = product.priceCents;
    if (customer.tier === "member" && product.memberDiscountEligible) {
      price = Math.round(price * 0.9);
    }
    subtotal += price * line.quantity;
  }
  let shipping = subtotal >= 7500 ? 0 : 499;
  if (req.shippingAddress.country !== "US") shipping += 1500;
  const tax = Math.round(subtotal * (await deps.tax.rateFor(req.shippingAddress)));
  const total = subtotal + shipping + tax;

  // reserve stock
  const reservation = await deps.inventory.reserve(req.lines);
  if (!reservation.ok) return { ok: false, error: "Out of stock: " + reservation.sku };

  // charge
  const charge = await deps.payments.charge(customer.paymentMethodId, total);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    return { ok: false, error: "Payment declined" };
  }

  // persist and notify
  const order = await deps.orders.insert({ customerId: customer.id, lines: req.lines, subtotal, shipping, tax, total, chargeId: charge.id });
  await deps.email.send(customer.email, "Your order " + order.id, "Thanks! Total: $" + (total / 100).toFixed(2));
  return { ok: true, orderId: order.id };
}
```

टिप्पणियाँ सुराग हैं: हर एक एक function नाम है जो होने की प्रतीक्षा कर रहा है। pricing खंड भी loop के अंदर हर product लाता है और shipping और tax की inline गणना करता है, इसलिए कोई भी छह निर्भरताओं को stub किए बिना pricing का परीक्षण नहीं कर सकता। यहाँ हर टिप्पणी वाले block पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) और शुद्ध pricing को side effects से अलग करने के लिए [चरण को विभाजित करें](../चरण-को-विभाजित-करें/) लागू करने के बाद वही व्यवहार है।

```typescript
export async function placeOrder(req: PlaceOrderRequest, deps: Deps): Promise<PlaceOrderResult> {
  const validation = await validateRequest(req, deps);
  if (!validation.ok) return validation;
  const { customer, products } = validation;

  const taxRate = await deps.tax.rateFor(req.shippingAddress);
  const pricing = priceOrder(req.lines, products, customer, req.shippingAddress, taxRate);

  const reservation = await deps.inventory.reserve(req.lines);
  if (!reservation.ok) return { ok: false, error: "Out of stock: " + reservation.sku };

  const charge = await chargeOrRelease(customer, pricing.totalCents, reservation.id, deps);
  if (!charge.ok) return { ok: false, error: "Payment declined" };

  const order = await deps.orders.insert({ customerId: customer.id, lines: req.lines, ...pricing, chargeId: charge.id });
  await sendConfirmation(customer, order.id, pricing.totalCents, deps);
  return { ok: true, orderId: order.id };
}

// Pure: no I/O, easy to test exhaustively.
export function priceOrder(
  lines: readonly OrderLine[],
  products: ReadonlyMap<string, Product>,
  customer: Customer,
  address: Address,
  taxRate: number,
): Pricing {
  const subtotalCents = lines.reduce(
    (sum, line) => sum + unitPriceCents(products.get(line.sku)!, customer) * line.quantity,
    0,
  );
  const shippingCents = shippingFeeCents(subtotalCents, address);
  const taxCents = Math.round(subtotalCents * taxRate);
  return { subtotalCents, shippingCents, taxCents, totalCents: subtotalCents + shippingCents + taxCents };
}

function unitPriceCents(product: Product, customer: Customer): number {
  const discounted = customer.tier === "member" && product.memberDiscountEligible;
  return discounted ? Math.round(product.priceCents * 0.9) : product.priceCents;
}

function shippingFeeCents(subtotalCents: number, address: Address): number {
  const base = subtotalCents >= 7500 ? 0 : 499;
  return address.country === "US" ? base : base + 1500;
}
```

शीर्ष-स्तरीय function अब अमूर्तन के एक स्तर पर चरणों की सूची के रूप में पढ़ता है। `priceOrder` एक [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) है जिसका आप कुछ milliseconds में सादे objects के साथ परीक्षण कर सकते हैं, और validation चरण लोड किए products लौटाता है ताकि pricing अब एक loop के अंदर I/O न करे। helpers `validateRequest`, `chargeOrRelease`, और `sendConfirmation` उसी तरह निकाले गए हैं और दिखाए नहीं गए। `priceOrder` में non-null assertion सुरक्षित है क्योंकि validation पहले ही पुष्टि कर चुका है कि हर SKU मौजूद है; अगर वह coupling आपको परेशान करता है, तो validation से इसके बजाय एक typed “priced line” संरचना लौटवाएँ।

refactored संस्करण कुल मिलाकर छोटा नहीं है। यह लंबा है, क्योंकि हर function का एक signature है। लाभ यह है कि हर टुकड़े को अपने आप पढ़ा, नाम दिया, परीक्षण किया, और बदला जा सकता है।

## मददगार रीफ़ैक्टरिंग

- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): काम का घोड़ा। *Refactoring* में, Fowler नोट करते हैं कि लगभग हमेशा, एक function को छोटा करने का मतलब यह एक refactoring लागू करना है। उम्मीदवारों के रूप में टिप्पणियाँ, loop bodies, और conditional branches देखें।
- [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/): अस्थायी variables को छोटे functions में बदलता है, जो उन साझा locals को हटाता है जो निकासी को अजीब बनाते हैं।
- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) और [पूरा ऑब्जेक्ट बनाए रखें](../पूरा-ऑब्जेक्ट-बनाए-रखें/): उन parameter सूचियों को सिकोड़ते हैं जो निकासी अन्यथा बनाती।
- [फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/): जब locals इतने उलझे हैं कि निकासी अव्यावहारिक है, तो function को एक object में बदलें जिसके fields locals रखते हैं, फिर स्वतंत्र रूप से methods निकालें।
- [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/): एक जटिल `if` की शर्त और हर branch को नामित functions में निकालें।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): जब एक लंबा `switch` type द्वारा व्यवहार चुनता है।
- [लूप विभाजित करें](../लूप-विभाजित-करें/): दो काम करने वाला एक loop दो loops बन जाता है, जिनमें से हर एक को फिर निकाला जा सकता है।
- [चरण को विभाजित करें](../चरण-को-विभाजित-करें/): एक गणना को चरणों में अलग करें, जैसे “data इकट्ठा करें, फिर गणना करें, फिर कार्य करें”, जो एक मध्यवर्ती data संरचना के ज़रिए संवाद करते हैं।

## कब उपयोग करें

एक लंबे function को सहना उचित है जब:

- फ़ंक्शन अमूर्तन के एक स्तर पर सरल कथनों का एक सपाट, रैखिक अनुक्रम है, जैसे एक कॉन्फ़िगरेशन बिल्डर, एक माइग्रेशन स्क्रिप्ट, या एक रूट टेबल। इसे विभाजित करना केवल एक सूची को बिखेर देगा।
- यह एक प्रसिद्ध एल्गोरिदम लागू करता है जिसका प्रकाशित रूप एक अकेली प्रक्रिया है, और इसे विभाजित करना संदर्भ के साथ पत्राचार को धुँधला कर देगा।
- यह एक गर्म आंतरिक लूप है जहाँ प्रोफ़ाइलिंग ने दिखाया है कि संरचना मायने रखती है। यह व्यावसायिक कोड में दुर्लभ है और माप द्वारा समर्थित होना चाहिए।
- एक बड़ा स्विच कथन कई मामलों को सरल परिणामों पर एक-से-एक मैप करता है, और मैपिंग सबसे स्पष्ट रूप है।
- यह एक परीक्षण है जो एक लंबे परिदृश्य से चरण दर चरण गुज़रता है, और हर चरण पठनीय है।

John Ousterhout की *A Philosophy of Software Design* एक उपयोगी प्रतिभार है: वे functions को इतना बारीक विभाजित करने के विरुद्ध चेतावनी देते हैं कि हर टुकड़ा उथला है और पाठक को कई छोटे functions में तर्क इकट्ठा करना पड़ता है। ऐसे functions का लक्ष्य रखें जो हर एक एक सरल नाम के पीछे जटिलता की एक अर्थपूर्ण मात्रा छिपाते हैं।

## कब उपयोग न करें

इसे तोड़ें जब:

- आपको यह समझाने के लिए टिप्पणियों की ज़रूरत है कि function के खंड क्या करते हैं।
- function अमूर्तन के स्तरों को मिलाता है, उदाहरण के लिए string formatting या SQL के बगल में business निर्णय।
- अलग खंड अलग कारणों से बदलते हैं, या अलग लोग इसके अलग भागों को संपादित करते रहते हैं।
- आप अन्य सभी को set up किए बिना एक भाग का परीक्षण नहीं कर सकते।
- nesting [एरो कोड](../एरो-कोड/) उत्पन्न करने के लिए पर्याप्त गहरा है, या conditional तर्क का पालन करना कठिन हो गया है ([कंडीशनल जटिलता](../कंडीशनल-जटिलता/))।
- आप इसमें एक और चरण जोड़ने वाले हैं। पहले निकालें, फिर जोड़ें।

## संबंधित पैटर्न

- [बड़ी क्लास](../बड़ी-क्लास/) और [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): एक स्तर ऊपर वही समस्या, एक function के बजाय एक class जो बहुत अधिक करती है।
- [एरो कोड](../एरो-कोड/): गहराई से nested conditionals, लंबे functions के अंदर एक सामान्य आकार।
- [कंडीशनल जटिलता](../कंडीशनल-जटिलता/): branching तर्क जो तब तक बढ़ता है जब तक यह एक function पर हावी न हो जाए।
- [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/): भोलेपन से functions निकालना लंबी parameter सूचियाँ बनाता है; दोनों smells अक्सर एक साथ ठीक किए जाते हैं।
- [रहस्यमय नाम](../रहस्यमय-नाम/): लंबे functions के अस्पष्ट नाम होते हैं क्योंकि कोई सटीक नाम फ़िट नहीं होता।
- [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/): एक वैध pattern जो, बिना ध्यान के छोड़ा जाए, लंबे functions उत्पन्न करता है।
- [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/): वह संरचना जिसकी ओर refactored उदाहरण बढ़ता है, शुद्ध गणना I/O से अलग।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ लिखा)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “FunctionLength”, martinfowler.com, 2016। <https://martinfowler.com/bliki/FunctionLength.html>
- Martin Fowler, refactorings का online catalog। <https://refactoring.com/catalog/>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, अध्याय 3, “Functions”।
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018।
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004।
- Thomas J. McCabe, “A Complexity Measure”, *IEEE Transactions on Software Engineering*, 1976। cyclomatic complexity का मूल।
- ESLint, “max-lines-per-function” नियम। <https://eslint.org/docs/latest/rules/max-lines-per-function>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
