---
title: एक्सेप्टर-कनेक्टर
slug: एक्सेप्टर-कनेक्टर
category: concurrency
kind: pattern
summary: नेटवर्क connections स्थापित करने और आरंभ करने को उनके ऊपर किए गए काम से अलग करें, निष्क्रिय connections के लिए एक acceptor, सक्रिय वालों के लिए एक connector, और दोनों के लिए एक ही सर्विस handlers उपयोग करते हुए।
aliases:
  - एक्सेप्टर-कनेक्टर
  - स्वीकारकर्ता-संयोजक
  - Acceptor-Connector
tags:
  - posa2
  - networking
  - connection-management
  - event-handling
related:
  - रिएक्टर
  - प्रोएक्टर
  - हाफ़-सिंक-हाफ़-एसिंक
  - कंपोनेंट-कॉन्फ़िगरेटर
  - फ़ैक्टरी-मेथड
  - रीट्राई
  - जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़
  - हैंडशेकिंग
---
# एक्सेप्टर-कनेक्टर

## सारांश

एक्सेप्टर-कनेक्टर नेटवर्क कोड को दो प्रकार के objects में बाँटता है: वे जो connections सेट करते हैं और वे जो उन्हें उपयोग करते हैं। एक *acceptor* निष्क्रिय रूप से peers के जुड़ने की प्रतीक्षा करता है, एक *connector* सक्रिय रूप से peers से जुड़ता है, और दोनों हर नए connection को एक नए बने *सर्विस handler* को सौंपते हैं जो application protocol चलाता है। सर्विस handler कभी नहीं जानता, या परवाह करता, कि किस पक्ष ने connection खोला।

## उद्देश्य

connection स्थापना और सर्विस आरंभ की सक्रिय और निष्क्रिय भूमिकाओं को उस प्रसंस्करण से अलग करें जो सर्विसें एक connection मौजूद होने के बाद करती हैं। यह आपको protocol कोड छुए बिना बदलने देता है कि connections कैसे बनते हैं (दिशा, transport, timeouts, पुनःप्रयास नीति, encryption), और connection कोड फिर से लिखे बिना नई सर्विसें जोड़ने देता है।

## समस्या

hardware दुकानों की एक श्रृंखला के लिए एक क्षेत्रीय inventory hub पर विचार करें। हर दुकान में point-of-sale terminals [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol) पर hub *से* जुड़ते हैं और items बेचते समय stock बदलाव stream करते हैं। hub दो supplier warehouses से *बाहर* भी जुड़ता है, जिनके सिस्टम firewalls के पीछे बैठते हैं जो केवल hub से बाहर जाने वाले traffic की अनुमति देते हैं। एक बार जुड़ने पर, दोनों प्रकार के link ठीक एक ही पंक्ति-उन्मुख protocol बोलते हैं: एक hello संदेश, फिर stock अपडेट, हर एक स्वीकृत।

पहला कार्यान्वयन स्वाभाविक रूप से बढ़ा। दुकान connections स्वीकार करने वाला सर्वर callback socket कॉन्फ़िगर करता है, hello भेजता है, आने वाली पंक्तियाँ parse करता है, stock अपडेट करता है, और disconnects log करता है। supplier client बाद में किसी और ने लिखा, जिसने parsing कोड को `connect` callback में कॉपी किया, उसमें बदलाव किए, और उसके बीच में पुनःप्रयास लॉजिक जोड़ा। अब protocol की दो प्रतियाँ हैं जो पहले ही भटक चुकी हैं: supplier पक्ष बँटी पंक्तियों को सही ढंग से नहीं संभालता, और केवल दुकान पक्ष संदेशों को मान्य करता है। TLS जोड़ने का मतलब दोनों को संपादित करना है। parser के लिए एक unit टेस्ट लिखने का मतलब एक वास्तविक socket खोलना है।

अंतर्निहित भ्रम यह है कि तीन असंबंधित चिंताएँ एक ही फ़ंक्शनों में रहती हैं: *connection कौन आरंभ करता है*, *connection कैसे तैयार होता है* (socket विकल्प, handshake, encryption), और *तैयार होने पर दोनों peers एक-दूसरे से क्या कहते हैं*। पहली दो परिचालन कारणों से बदलती हैं; तीसरी व्यावसायिक कारणों से।

## संदर्भ और प्रभावी कारक

- **connection भूमिकाएँ असममित हैं, सर्विसें नहीं।** एक पक्ष सुनता है और एक पक्ष dial करता है, लेकिन handshake के बाद दोनों संदेशों का आदान-प्रदान करने वाले peers हैं।
- **connection सेटअप की अपनी जटिलता है।** binding, listening, timeouts, backoff के साथ पुनःप्रयास, keepalives, और TLS handshakes एक अच्छी तरह से परीक्षित घर के हक़दार हैं।
- **सर्विसें connection लॉजिक से अलग कारणों से बदलती हैं।** नए संदेश प्रकार मासिक आते हैं; firewall नियम और transports वार्षिक बदलते हैं।
- **तैनाती topology बदलती है।** एक सर्विस जो कल connections स्वीकार करती थी उसे कल बाहर dial करना पड़ सकता है जब एक peer एक firewall या NAT के पीछे चला जाए।
- **कई connections एक साथ स्थापित होते हैं।** एक hub को startup पर हर handshake पर रुके बिना सैकड़ों peers से समानांतर में जुड़ना पड़ सकता है।
- **अतिरिक्त परतों की कुछ लागत है।** हर abstraction उस कोड में अप्रत्यक्षता जोड़ता है जिसे debug करना पहले से कठिन है।

## समाधान

तीन भूमिकाएँ प्रस्तुत करें और उन्हें कड़ाई से अलग रखें:

- **सर्विस handler**: एक पहले से स्थापित, पहले से कॉन्फ़िगर किए connection पर application protocol का एक छोर लागू करता है। इसमें एक `open` hook है जिसे connection तैयार होने पर एक बार कॉल किया जाता है, जिसके बाद यह पढ़ता, लिखता, और अंततः बंद करता है।
- **Acceptor**: एक factory जो निष्क्रिय रूप से एक endpoint पर सुनता है, हर आने वाला connection स्वीकार करता है, उसे तैयार करता है, एक सर्विस handler बनाता है, और `open` कॉल करके उसे सक्रिय करता है। फिर यह वापस सुनने लगता है।
- **Connector**: एक factory जो सक्रिय रूप से एक दूरस्थ endpoint से synchronously या asynchronously जुड़ता है, connection पूरा होने की प्रतीक्षा करता है (एक timeout के साथ), उसे तैयार करता है, एक सर्विस handler बनाता है, और उसे सक्रिय करता है। विफल प्रयास यहाँ रिपोर्ट या पुनःप्रयास किए जाते हैं, handler में कभी नहीं।
- **Dispatcher**: वह [रिएक्टर](../रिएक्टर/) या [प्रोएक्टर](../प्रोएक्टर/) जो acceptor को आने वाले connections और connector को पूरे हुए connections की सूचना देता है। कई runtimes में यह networking library के नीचे का event loop है।
- **Transport endpoint**: socket या समान handle जिसे acceptor और connector बनाते हैं और handler को देते हैं।

दोनों factories एक handler factory लेते हैं, जो फ़ंक्शन रूप में एक [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/) है, ताकि एक ही acceptor और connector किसी भी प्रकार की सर्विस बना सकें। connection का आरंभ handler के देखने से पहले पूरी तरह समाप्त हो जाता है, इसलिए एक handler मान सकता है कि socket जुड़ा, कॉन्फ़िगर, और, अगर आवश्यक हो, encrypted है।

## संरचना

```mermaid
classDiagram
    class ServiceHandler {
        <<interface>>
        +open(socket)
    }
    class Acceptor {
        -makeHandler: HandlerFactory
        +listen(port)
        -activate(socket)
    }
    class Connector {
        -makeHandler: HandlerFactory
        +connect(peer) Promise~ServiceHandler~
    }
    class StockSyncHandler {
        +open(socket)
    }
    class Dispatcher {
        <<event loop>>
    }
    Acceptor ..> ServiceHandler : creates and opens
    Connector ..> ServiceHandler : creates and opens
    ServiceHandler <|.. StockSyncHandler
    Acceptor --> Dispatcher : notified of new connections
    Connector --> Dispatcher : notified of completed connects
```

acceptor और connector इवेंट के लिए dispatcher पर और सक्रियण के लिए handler interface पर निर्भर करते हैं, लेकिन कभी एक ठोस protocol पर नहीं। `StockSyncHandler` किसी भी factory पर निर्भर नहीं करता। hub पर, acceptor दुकान terminals के लिए handlers बनाता है और connector supplier warehouses के लिए handlers बनाता है, और दोनों एक तैयार socket पर बात करने वाले समान `StockSyncHandler` objects के रूप में समाप्त होते हैं।

## उदाहरण

उदाहरण Node.js `net` module उपयोग करता है। सर्विस handler stock protocol लागू करता है और कुछ नहीं:

```typescript
import net from "node:net";

export interface PeerAddress {
  host: string;
  port: number;
}

export interface ServiceHandler {
  open(socket: net.Socket): void;
}

export type HandlerFactory = (peer: PeerAddress) => ServiceHandler;

interface StockUpdate {
  type: "stock";
  seq: number;
  warehouse: string;
  sku: string;
  onHand: number;
}

function isStockUpdate(value: unknown): value is StockUpdate {
  const m = value as Partial<StockUpdate> | null;
  return (
    m?.type === "stock" && Number.isInteger(m.seq) && typeof m.warehouse === "string" &&
    typeof m.sku === "string" && Number.isInteger(m.onHand)
  );
}

export class StockLedger {
  private readonly levels = new Map<string, number>();
  constructor(readonly nodeId: string) {}

  apply(update: StockUpdate): void {
    this.levels.set(`${update.warehouse}:${update.sku}`, update.onHand);
  }

  level(warehouse: string, sku: string): number | undefined {
    return this.levels.get(`${warehouse}:${sku}`);
  }
}

// One end of the protocol. Knows nothing about who dialed whom.
export class StockSyncHandler implements ServiceHandler {
  private pending = "";

  constructor(private readonly peer: PeerAddress, private readonly ledger: StockLedger) {}

  open(socket: net.Socket): void {
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => this.receive(socket, chunk));
    socket.on("error", (error) => console.warn(`${this.label()}: ${error.message}`));
    socket.on("close", () => console.info(`${this.label()}: disconnected`));
    this.send(socket, { type: "hello", node: this.ledger.nodeId });
  }

  private receive(socket: net.Socket, chunk: string): void {
    this.pending += chunk;
    let newline = this.pending.indexOf("\n");
    while (newline >= 0) {
      const line = this.pending.slice(0, newline).trim();
      this.pending = this.pending.slice(newline + 1);
      if (line) this.handleLine(socket, line);
      newline = this.pending.indexOf("\n");
    }
  }

  private handleLine(socket: net.Socket, line: string): void {
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      socket.destroy(new Error("malformed frame"));
      return;
    }
    if (isStockUpdate(message)) {
      this.ledger.apply(message);
      this.send(socket, { type: "ack", seq: message.seq });
    }
  }

  private send(socket: net.Socket, message: object): void {
    socket.write(JSON.stringify(message) + "\n");
  }

  private label(): string {
    return `peer ${this.peer.host}:${this.peer.port}`;
  }
}
```

acceptor और connector connection सेटअप के हर विवरण के स्वामी हैं: socket विकल्प, timeouts, और सक्रियण का क्षण।

```typescript
function prepare(socket: net.Socket): void {
  socket.setNoDelay(true);
  socket.setKeepAlive(true, 30_000);
}

export class Acceptor {
  private server: net.Server | null = null;

  constructor(private readonly makeHandler: HandlerFactory) {}

  listen(port: number, host = "0.0.0.0"): Promise<void> {
    return new Promise((resolve, reject) => {
      const server = net.createServer((socket) => this.activate(socket));
      server.once("error", reject);
      server.listen(port, host, () => {
        server.off("error", reject);
        server.on("error", (error) => console.error(`acceptor on ${port}: ${error.message}`));
        this.server = server;
        resolve();
      });
    });
  }

  private activate(socket: net.Socket): void {
    prepare(socket);
    const peer = { host: socket.remoteAddress ?? "unknown", port: socket.remotePort ?? 0 };
    this.makeHandler(peer).open(socket);
  }

  close(): Promise<void> {
    return new Promise((resolve) => (this.server ? this.server.close(() => resolve()) : resolve()));
  }
}

export class Connector {
  constructor(
    private readonly makeHandler: HandlerFactory,
    private readonly timeoutMs = 5_000,
  ) {}

  connect(peer: PeerAddress): Promise<ServiceHandler> {
    return new Promise((resolve, reject) => {
      const socket = net.connect({ host: peer.host, port: peer.port });
      const timer = setTimeout(
        () => socket.destroy(new Error(`connect to ${peer.host}:${peer.port} timed out`)),
        this.timeoutMs,
      );
      const onError = (error: Error) => {
        clearTimeout(timer);
        reject(error);
      };
      socket.once("error", onError);
      socket.once("connect", () => {
        clearTimeout(timer);
        socket.off("error", onError);
        prepare(socket);
        const handler = this.makeHandler(peer);
        handler.open(socket);
        resolve(handler);
      });
    });
  }

  async connectWithRetry(peer: PeerAddress, attempts = 5, baseDelayMs = 500): Promise<ServiceHandler> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.connect(peer);
      } catch (error) {
        if (attempt >= attempts) throw error;
        const delay = Math.random() * baseDelayMs * 2 ** attempt; // full jitter
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
}
```

hub को जोड़ने में कुछ पंक्तियाँ लगती हैं। एक handler factory दोनों दिशाओं की सेवा करता है:

```typescript
const ledger = new StockLedger("hub-midwest-1");
const stockSync: HandlerFactory = (peer) => new StockSyncHandler(peer, ledger);

const acceptor = new Acceptor(stockSync);
await acceptor.listen(7400); // store terminals dial in

const connector = new Connector(stockSync, 3_000);
const suppliers: PeerAddress[] = [
  { host: "wh-columbus.supplier.example", port: 7400 },
  { host: "wh-memphis.supplier.example", port: 7400 },
];

// Connect to all suppliers in parallel; one slow handshake does not delay the others.
const outcomes = await Promise.allSettled(suppliers.map((peer) => connector.connectWithRetry(peer)));
outcomes.forEach((outcome, i) => {
  if (outcome.status === "rejected") console.error(`supplier ${suppliers[i]?.host} unreachable`, outcome.reason);
});
```

अब उन बदलावों पर विचार करें जो पहले दर्द देते थे। supplier links को encrypt करने का मतलब एक `TlsConnector` है जो `tls.connect` कॉल करता है और `secureConnect` पर handler सक्रिय करता है; क्योंकि `tls.TLSSocket` `net.Socket` का विस्तार करता है, `StockSyncHandler` अछूता रहता है। एक supplier जो firewall के बाहर जाकर अंदर dial करना शुरू करता है उसे कोई कोड बदलाव नहीं चाहिए, केवल `suppliers` से एक प्रविष्टि हटाना। और protocol को एक in-memory duplex stream के एक छोर के साथ `open` कॉल करके unit टेस्ट किया जा सकता है।

## कब उपयोग करें

- एक सर्विस को कुछ peers से connections स्वीकार करने और दूसरों से connections आरंभ करने दोनों हैं, दोनों दिशाओं में एक ही protocol के साथ।
- connection सेटअप ग़ैर-तुच्छ है: timeouts, पुनःप्रयास, backoff, socket विकल्प, TLS, प्रमाणीकरण handshakes, या proxy traversal।
- आपको कई बाहर जाने वाले connections समवर्ती रूप से स्थापित करने हैं, उदाहरण के लिए startup पर सैकड़ों peers से जुड़ने वाला एक gateway।
- client और सर्वर की भूमिकाएँ तैनाती topology, firewalls, या NAT नियमों के बदलने पर पलट सकती हैं।
- आप चाहते हैं कि protocol handlers वास्तविक sockets के बिना परीक्षण योग्य और transports में पुनः उपयोग योग्य हों।
- आप एक framework या middleware परत बना रहे हैं जहाँ applications सर्विसें जोड़ते हैं और framework connections प्रबंधित करता है।

## कब उपयोग न करें

- एक सरल client जो एक सर्वर से एक connection बनाता है। एक सीधी `connect` कॉल और एक फ़ंक्शन स्पष्ट हैं।
- request-response HTTP सर्विसें जहाँ एक परिपक्व सर्वर framework पहले से connections स्वीकार करने का स्वामी है; आपका कोड connections के नहीं, requests के स्तर पर काम करता है।
- UDP जैसे connectionless protocols, जहाँ स्थापित और आरंभ करने को कोई connection नहीं।
- अल्पकालिक scripts और tools, जहाँ एक अलग acceptor, connector, और handler तिकड़ी बिना लाभ की औपचारिकता है।
- जब connection pooling वास्तविक समस्या हो। connections का एक [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/) स्थापित links का पुनः उपयोग करता है; एक्सेप्टर-कनेक्टर उन्हें बनाता और आरंभ करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| protocol कोड एक बार लिखा जाता है और जो भी पक्ष आरंभ करे काम करता है | एक सादे सर्वर callback से अधिक classes और अप्रत्यक्षता |
| connection नीतियाँ (timeouts, पुनःप्रयास, TLS) एक परीक्षित स्थान में रहती हैं | handler का जीवनचक्र अब दो objects में बँटा है, जो debugging को जटिल बनाता है |
| कई बाहर जाने वाले connections समवर्ती रूप से स्थापित हो सकते हैं | त्रुटि रिपोर्टिंग एक सीमा पार करती है: connector विफल होता है, handler कभी मौजूद नहीं होता |
| handlers को in-memory streams के साथ unit test करना आसान है | एकल-connection programs के लिए, संरचना अति-इंजीनियरिंग है |
| नई सर्विसें एक factory के ज़रिए मौजूदा acceptors और connectors में जुड़ती हैं | asynchronous connect लॉजिक सूक्ष्म है (timeouts, देर से पूर्णताएँ, सफ़ाई) |

केंद्रीय तनाव अलगाव और तात्कालिकता के बीच है। connection सेटअप को सर्विस handlers से बाहर रखना जैसे ही दो दिशाएँ, दो transports, या दो टीमें हों लाभ देता है। तब तक, यह कोड पढ़ते समय पालन करने को एक और hop है। संकेत कि आपको पैटर्न चाहिए दोहराव है: एक ही protocol parsing एक `listen` कॉल और एक `connect` कॉल दोनों के बगल में रहना, या संदेश संचालन के अंदर उलझा पुनःप्रयास लॉजिक।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सक्रियण से पहले आरंभ समाप्त करें।** handler का `open` तभी कॉल करें जब connection पूरी तरह स्थापित और कॉन्फ़िगर हो। एक handler जो एक आधा-खुला या अभी-तक-अनएन्क्रिप्टेड socket प्राप्त करता है उद्देश्य को विफल करता है।
- **देर से पूर्णताएँ संभालें।** एक asynchronous connect उसके timeout चलने के बाद पूरा हो सकता है। timeout पर socket नष्ट करें, जैसा उदाहरण करता है, ताकि एक देर से आया `connect` इवेंट कभी एक handler सक्रिय न करे।
- **connector में backoff के साथ पुनःप्रयास करें।** [रीट्राई](../रीट्राई/) को [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/) के साथ उपयोग करें ताकि restart होता hub हर supplier को एक साथ न मारे। एक गिरे connection के बाद उसी connector के ज़रिए फिर से जुड़ें।
- **handshake को जान-बूझकर protocol या transport का हिस्सा बनाएँ।** एक application-स्तरीय [हैंडशेकिंग](../हैंडशेकिंग/) चरण (hello संदेश) handler में संबंधित है; transport सुरक्षा acceptor या connector में संबंधित है।
- **acceptor back pressure नियंत्रित करें।** समवर्ती connections सीमित करें (Node.js में `server.maxConnections`) और अधिभारित होने पर ऐसे handlers बनाने के बजाय स्वीकार करना रोकें जिनकी आप सेवा नहीं कर सकते।
- **समवर्तिता मॉडल अलग से चुनें।** handlers event loop पर, एक [थ्रेड पूल](../थ्रेड-पूल/) पर, या हर एक अपने thread में चल सकता है। [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/) एक सामान्य संयोजन है: asynchronous accept और connect, synchronous सर्विस प्रसंस्करण।
- **ज़रूरत हो तो runtime पर सर्विसें कॉन्फ़िगर करें।** [कंपोनेंट कॉन्फ़िगरेटर](../कंपोनेंट-कॉन्फ़िगरेटर/) handler factories को गतिशील रूप से load और link कर सकता है, जिस तरह क्लासिक `inetd` superserver ports को सर्विसों पर map करता है।

## ज्ञात उपयोग

- यूनिक्स `inetd` superserver कई ports पर सुनता है और, जब एक connection आता है, उस port के लिए पंजीकृत सर्विस शुरू करता है; यह उन सर्विसों के लिए acceptor भूमिका निभाता है जो सुनने के बारे में कुछ नहीं जानतीं।
- एसीई framework `ACE_Acceptor`, `ACE_Connector`, और `ACE_Svc_Handler` templates देता है जो पैटर्न को सीधे लागू करते हैं।
- टीएओ real-time CORBA ORB clients और सर्वरों के बीच connections स्थापित करने के लिए अपने ORB core में acceptors और connectors उपयोग करता है।
- नेटी, Java networking framework, `ServerBootstrap` (स्वीकार करना) को `Bootstrap` (जुड़ना) से अलग करता है, जबकि दोनों नए channels पर एक ही प्रकार की `ChannelHandler` pipeline स्थापित करते हैं।

## संबंधित पैटर्न

- [रिएक्टर](../रिएक्टर/): “connection आया” और “connect पूरा हुआ” इवेंट demultiplex करता है जो acceptors और connectors को चलाते हैं।
- [प्रोएक्टर](../प्रोएक्टर/): पूर्णता-आधारित वैकल्पिक dispatcher, जहाँ accept और connect asynchronous ऑपरेशन हैं।
- [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/): आमतौर पर संयुक्त ताकि connection सेटअप asynchronous और सर्विस प्रसंस्करण synchronous हो।
- [कंपोनेंट कॉन्फ़िगरेटर](../कंपोनेंट-कॉन्फ़िगरेटर/): बिना फिर से compile किए कॉन्फ़िगर करता है कि एक acceptor या connector कौन से सर्विस handlers बनाता है।
- [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/): acceptor और connector को दिया गया handler factory फ़ंक्शन रूप में यही पैटर्न है।
- [रीट्राई](../रीट्राई/) और [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/): नीतियाँ जो एक connector सक्रिय connection प्रयास विफल होने पर लागू करता है।
- [हैंडशेकिंग](../हैंडशेकिंग/): protocol-स्तरीय अभिवादन जो एक सर्विस handler सक्रिय होने पर करता है।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। मानक catalog प्रविष्टि। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, “Acceptor-Connector: An Object Creational Pattern for Connecting and Initializing Communication Services”। एक पूर्व version Robert Martin, Dirk Riehle, और Frank Buschmann (संपादक), *Pattern Languages of Program Design 3*, Addison-Wesley, 1997 में प्रकाशित हुआ। <https://www.dre.vanderbilt.edu/~schmidt/PDF/Acc-Con.pdf>
- Douglas C. Schmidt और Stephen D. Huston, *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*, Addison-Wesley, 2002। ACE acceptor-connector framework को गहराई से कवर करती है।
- W. Richard Stevens, Bill Fenner, और Andrew M. Rudoff, *UNIX Network Programming, Volume 1: The Sockets Networking API*, तीसरा संस्करण, Addison-Wesley, 2003। निष्क्रिय `listen`/`accept` और सक्रिय `connect` primitives जिन्हें पैटर्न लपेटता है।
- Node.js दस्तावेज़ीकरण, “Net”। <https://nodejs.org/api/net.html>
- Adaptive Communication Environment (ACE) मुख पृष्ठ। <https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Wikipedia, “Berkeley sockets”। <https://en.wikipedia.org/wiki/Berkeley_sockets>
