---
title: पीयर-टू-पीयर आर्किटेक्चर
slug: पीयर-टू-पीयर-आर्किटेक्चर
category: architecture
kind: pattern
summary: समान नोड से एक सिस्टम बनाएँ जिनमें से हर एक क्लाइंट और सर्वर दोनों के रूप में कार्य करता है, एक केंद्रीय सर्वर के बजाय सीधे एक-दूसरे के साथ संसाधन साझा करते हुए।
aliases:
  - पीयर-टू-पीयर आर्किटेक्चर
  - पीयर-टू-पीयर नेटवर्क
  - P2P
  - Peer-to-peer network
tags:
  - architecture-style
  - distributed-systems
  - decentralization
  - networking
related:
  - क्लाइंट-सर्वर-आर्किटेक्चर
  - गॉसिप-प्रसार
  - कंसिस्टेंट-हैशिंग
  - लीडरलेस-रेप्लिकेशन
  - कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप
  - हार्टबीट
  - ब्रोकर
  - वर्ज़न-वेक्टर
---
# पीयर-टू-पीयर आर्किटेक्चर

## सारांश

एक [peer-to-peer](https://en.wikipedia.org/wiki/Peer-to-peer) (P2P) आर्किटेक्चर में, हर नोड एक पीयर है: यह दूसरे पीयर से संसाधनों का उपभोग करता है और उन्हें संसाधन देता है, एक साथ क्लाइंट और सर्वर की भूमिका निभाते हुए। पीयर एक-दूसरे को खोजते हैं, सीधे डेटा का आदान-प्रदान करते हैं, और जुड़ते और छोड़ते हुए सिस्टम को चालू रखते हैं। क्षमता भागीदारी के साथ बढ़ती है, और ओवरलोड करने, भुगतान करने, या बंद करने के लिए कोई केंद्रीय सर्वर नहीं है।

## अन्य नाम

P2P, पीयर-टू-पीयर नेटवर्क। ओवरले नेटवर्क उस तार्किक नेटवर्क का वर्णन करता है जो पीयर भौतिक नेटवर्क के ऊपर बनाते हैं।

## उद्देश्य

भंडारण, बैंडविड्थ और गणना को कई समान प्रतिभागियों में वितरित करें ताकि सिस्टम प्रतिभागियों की संख्या के साथ स्केल करे, उनमें से किसी के भी खोने पर बचा रहे, और एक अकेले मालिक या विफलता के एक अकेले बिंदु पर निर्भर न हो।

## समस्या

एक रिटेल श्रृंखला की 900 दुकानें हैं, हर एक में एक दर्जन सेल्फ़-चेकआउट कियोस्क और मूल्य डिस्प्ले। हर सोमवार सुबह, मुख्यालय एक 2 GB अपडेट प्रकाशित करता है: नया कैटलॉग, प्रोडक्ट इमेज, और एक सॉफ़्टवेयर पैच। हर डिवाइस इसे हर दुकान के मामूली इंटरनेट कनेक्शन पर एक केंद्रीय अपडेट सर्वर से डाउनलोड करता है।

परिणाम अनुमानित है। सुबह 6 बजे लगभग 10,000 डिवाइस एक साथ अपडेट सर्वर पर पहुँचते हैं। सर्वर की बैंडविड्थ संतृप्त होती है और डाउनलोड रेंगते हैं। हर दुकान का अपलिंक एक ही 2 GB फ़ाइल की बारह समान कॉपियाँ ढोता है, हर कियोस्क के लिए एक, इसलिए अपडेट के दौरान दुकान के कार्ड भुगतान धीमे होते हैं। क्लाउड egress बिल भारी है। जब अपडेट सर्वर का आउटेज होता है, तो किसी दुकान को अपडेट बिल्कुल नहीं मिलता।

एक दुकान के कियोस्क एक ही स्थानीय नेटवर्क पर बैठते हैं और दिन के अधिकांश समय उनके पास अतिरिक्त डिस्क और बैंडविड्थ है। अगर हर कियोस्क अपने पड़ोसियों से अपडेट के टुकड़े ला सके, तो दुकान अपडेट एक बार डाउनलोड करेगी, और केंद्रीय सर्वर ट्रैफ़िक का एक अंश परोसेगा।

## संदर्भ और प्रभावी कारक

- **माँग प्रतिभागियों के साथ बढ़ती है।** क्लाइंट-सर्वर में, अधिक क्लाइंट का मतलब अधिक सर्वर लोड। आप चाहते हैं कि इसके बजाय अधिक प्रतिभागियों का मतलब अधिक क्षमता हो।
- **संसाधन किनारे पर बैठते हैं।** डिवाइस के पास स्वयं निष्क्रिय भंडारण, बैंडविड्थ और CPU है।
- **प्रतिभागी आते-जाते हैं।** पीयर क्रैश, स्लीप, रीबूट होते हैं और कनेक्टिविटी खोते हैं। बदलाव (churn) सामान्य है, असाधारण नहीं।
- **किसी पर पूरा भरोसा नहीं।** एक पीयर बग वाला, पुराना, या दुर्भावनापूर्ण हो सकता है, इसलिए डेटा सत्यापन योग्य होना चाहिए।
- **केंद्र के बिना खोज कठिन है।** एक नए पीयर को एक सुपरिचित सर्वर के बिना, या केवल एक न्यूनतम सर्वर के साथ, दूसरों को खोजना होगा।
- **नेटवर्क रास्ते में आते हैं।** फ़ायरवॉल और NAT (network address translation) डिवाइस आने वाले कनेक्शन रोकते हैं, जिनकी पीयर को ज़रूरत है।
- **संगति कठिन है।** एक अकेले प्राधिकारी के बिना, पीयर वर्तमान स्थिति के बारे में असहमत हो सकते हैं।

## समाधान

हर नोड को एक ही सॉफ़्टवेयर और एक ही ज़िम्मेदारियाँ दें। हर पीयर:

- दूसरे पीयर को कोई संसाधन **देता है**: फ़ाइल टुकड़े, भंडारण स्थान, रिले बैंडविड्थ, गणना।
- ज़रूरत पड़ने पर दूसरे पीयर से संसाधनों का **उपभोग करता है**।
- नेटवर्क का एक **आंशिक दृश्य बनाए रखता है**: कुछ दूसरे पीयर की एक सूची, पीयर के आने-जाने पर ताज़ा की गई। किसी पीयर को सबको जानने की ज़रूरत नहीं।
- ओवरले के ज़रिए **संसाधन खोजता है**, या तो पड़ोसियों से पूछकर या एक संरचित लुकअप योजना का उपयोग करके।
- जो पाता है उसे **सत्यापित करता है**, आमतौर पर क्रिप्टोग्राफ़िक हैश से, क्योंकि वह भेजने वाले पर भरोसा नहीं कर सकता।

RFC 5694 एक P2P सिस्टम को ऐसे सिस्टम के रूप में चित्रित करता है जहाँ संसाधन साझा करने वाले तत्व एक-दूसरे को सेवाएँ देते भी हैं और उनसे सेवाएँ माँगते भी हैं। उस व्यापक परिभाषा के भीतर, डिज़ाइन इसमें अलग हैं कि वे चीज़ें कैसे खोजते हैं:

- **असंरचित ओवरले** पीयर को कमोबेश यादृच्छिक रूप से जोड़ते हैं। लुकअप पड़ोसियों से होकर बाढ़ या यादृच्छिक चाल करते हैं, जैसा शुरुआती [Gnutella](https://en.wikipedia.org/wiki/Gnutella) ने किया। सरल और churn के प्रति मज़बूत, लेकिन खोजें महँगी हैं और सफल होने की गारंटी नहीं।
- **संरचित ओवरले** पीयर को इस तरह व्यवस्थित करते हैं कि हर की का एक निश्चित घर हो, आमतौर पर Chord या [Kademlia](https://en.wikipedia.org/wiki/Kademlia) जैसी एक [distributed hash table](https://en.wikipedia.org/wiki/Distributed_hash_table) (DHT) के ज़रिए। कोई भी की लघुगणकीय संख्या में हॉप में मिलती है।
- **संकर डिज़ाइन** एक काम (इंडेक्सिंग, बूटस्ट्रैपिंग, या समन्वय) के लिए एक छोटा केंद्रीय तत्व रखते हैं और भारी काम पीयर टू पीयर करते हैं। Napster के पास पीयर-टू-पीयर स्थानांतरण के साथ एक केंद्रीय इंडेक्स था; BitTorrent पीयर खोजने के लिए ट्रैकर या एक DHT का उपयोग करता है, फिर फ़ाइल टुकड़ों का सीधे आदान-प्रदान करता है।

[क्लाइंट-सर्वर आर्किटेक्चर](../क्लाइंट-सर्वर-आर्किटेक्चर/) से परिभाषित अंतर सममिति है। एक सर्वर कभी एक क्लाइंट से कुछ नहीं माँगता; एक पीयर नियमित रूप से उसी पीयर से माँगता है जिसकी उसने एक क्षण पहले सेवा की। यह एक [ब्रोकर](../ब्रोकर/) से भी अलग है, जहाँ एक मध्यस्थ हर रिक्वेस्ट को रूट करता है: पीयर एक-दूसरे को खोज लेने के बाद सीधे बात करते हैं।

## संरचना

```mermaid
flowchart LR
    HQ[(Origin seed<br/>HQ update server)]
    subgraph store214 [Store 214 LAN]
      K1[Kiosk 1]
      K2[Kiosk 2]
      K3[Kiosk 3]
      K4[Kiosk 4]
    end
    HQ -. a few pieces .-> K1
    HQ -. a few pieces .-> K3
    K1 <--> K2
    K1 <--> K3
    K2 <--> K4
    K3 <--> K4
    K2 <--> K3
```

हर कियोस्क पहले अपडेट का मैनिफ़ेस्ट सीखता है: टुकड़ों और उनके हैश की एक सूची। यह अपने पड़ोसियों से पूछता है कि उनके पास कौन-से टुकड़े हैं, ग़ायब टुकड़े उस पड़ोसी से लाता है जिसके पास वे हैं, और हर टुकड़े को मैनिफ़ेस्ट के विरुद्ध सत्यापित करता है। जैसे ही एक कियोस्क के पास एक टुकड़ा होता है, वह उसे दूसरों को परोसता है। मूल सीड को हर टुकड़ा दुकान में मोटे तौर पर केवल एक बार भेजना पड़ता है; उसके बाद दुकान के कियोस्क एक-दूसरे को देते हैं। हर कड़ी दो-तरफ़ा है: हर कियोस्क अपलोड और डाउनलोड दोनों करता है।

## उदाहरण

यह TypeScript पीयर निश्चित आकार के टुकड़ों में बँटा एक अपडेट साझा करता है। नेटवर्क ट्रांसपोर्ट एक इंटरफ़ेस के पीछे एब्स्ट्रैक्ट है ताकि उदाहरण मेमोरी में चले; प्रोडक्शन में यह TCP, QUIC, या WebRTC डेटा चैनल पर बैठेगा। मैनिफ़ेस्ट, जो टुकड़ों के हैश सूचीबद्ध करता है, मुख्यालय से आता है और विश्वास का आधार है: पीयर अविश्वसनीय हैं, टुकड़े सत्यापित होते हैं।

```typescript
import { createHash } from "node:crypto";

export interface Manifest {
  updateId: string;
  pieceSize: number;
  pieceHashes: string[]; // SHA-256, hex
}

export interface PeerTransport {
  /** Ask a peer which piece indexes it holds. */
  havePieces(peerId: string, updateId: string): Promise<number[]>;
  /** Ask a peer for one piece. Resolves undefined if the peer does not have it. */
  fetchPiece(peerId: string, updateId: string, index: number): Promise<Uint8Array | undefined>;
}

const sha256 = (data: Uint8Array): string => createHash("sha256").update(data).digest("hex");

export class UpdatePeer {
  private readonly pieces = new Map<number, Uint8Array>();
  private readonly neighbors = new Set<string>();

  constructor(public readonly id: string, private readonly manifest: Manifest, private readonly transport: PeerTransport) {}

  // ---- server role: answer other peers ----
  servedPieceIndexes(updateId: string): number[] {
    return updateId === this.manifest.updateId ? [...this.pieces.keys()] : [];
  }

  servePiece(updateId: string, index: number): Uint8Array | undefined {
    return updateId === this.manifest.updateId ? this.pieces.get(index) : undefined;
  }

  // ---- membership: partial view of the network ----
  addNeighbor(peerId: string): void {
    if (peerId !== this.id) this.neighbors.add(peerId);
  }

  removeNeighbor(peerId: string): void {
    this.neighbors.delete(peerId);
  }

  // ---- client role: fetch what we are missing ----
  get isComplete(): boolean {
    return this.pieces.size === this.manifest.pieceHashes.length;
  }

  acceptPiece(index: number, data: Uint8Array): boolean {
    if (sha256(data) !== this.manifest.pieceHashes[index]) return false; // corrupt or malicious
    this.pieces.set(index, data);
    return true;
  }

  async syncRound(): Promise<number> {
    const { updateId } = this.manifest;
    const holders = new Map<number, string[]>();

    for (const peer of this.neighbors) {
      try {
        for (const index of await this.transport.havePieces(peer, updateId)) {
          if (!this.pieces.has(index)) holders.set(index, [...(holders.get(index) ?? []), peer]);
        }
      } catch {
        this.removeNeighbor(peer); // unreachable peers drop out of our view
      }
    }

    // Rarest first: pieces held by few peers are the ones most at risk of disappearing.
    const wanted = [...holders.entries()].sort((a, b) => a[1].length - b[1].length);
    let fetched = 0;
    for (const [index, peers] of wanted) {
      const source = peers[Math.floor(Math.random() * peers.length)]!;
      const data = await this.transport.fetchPiece(source, updateId, index).catch(() => undefined);
      if (data && this.acceptPiece(index, data)) fetched++;
    }
    return fetched;
  }

  assemble(): Uint8Array {
    if (!this.isComplete) throw new Error(`${this.id} is missing pieces`);
    const ordered = this.manifest.pieceHashes.map((_, i) => this.pieces.get(i)!);
    const out = new Uint8Array(ordered.reduce((n, p) => n + p.length, 0));
    let offset = 0;
    for (const piece of ordered) { out.set(piece, offset); offset += piece.length; }
    return out;
  }
}
```

उपयोग: एक इन-मेमोरी ट्रांसपोर्ट एक दुकान में चार कियोस्क जोड़ता है। मुख्यालय दो कियोस्क में से हर एक को दो टुकड़े सीड करता है; कियोस्क बाकी आपस में पूरा करते हैं।

```typescript
class InMemoryTransport implements PeerTransport {
  readonly peers = new Map<string, UpdatePeer>();
  async havePieces(peerId: string, updateId: string): Promise<number[]> {
    const peer = this.peers.get(peerId);
    if (!peer) throw new Error(`unreachable: ${peerId}`);
    return peer.servedPieceIndexes(updateId);
  }
  async fetchPiece(peerId: string, updateId: string, index: number): Promise<Uint8Array | undefined> {
    return this.peers.get(peerId)?.servePiece(updateId, index);
  }
}

// Headquarters builds the update and its manifest.
const update = new TextEncoder().encode("catalog-2026-w50|prices|images|kiosk-patch-4.2.1".repeat(1_000));
const pieceSize = 8_192;
const rawPieces: Uint8Array[] = [];
for (let o = 0; o < update.length; o += pieceSize) rawPieces.push(update.slice(o, o + pieceSize));
const manifest: Manifest = { updateId: "2026-w50", pieceSize, pieceHashes: rawPieces.map(sha256) };

const transport = new InMemoryTransport();
const kiosks = ["k1", "k2", "k3", "k4"].map((id) => new UpdatePeer(id, manifest, transport));
for (const k of kiosks) {
  transport.peers.set(k.id, k);
  for (const other of kiosks) k.addNeighbor(other.id);
}

// The origin seeds each piece into the store once, split between two kiosks.
rawPieces.forEach((piece, i) => kiosks[i % 2 === 0 ? 0 : 2]!.acceptPiece(i, piece));

let rounds = 0;
while (!kiosks.every((k) => k.isComplete) && rounds < 10) {
  rounds++;
  await Promise.all(kiosks.map((k) => k.syncRound()));
}
console.log(`all kiosks complete after ${rounds} rounds:`, kiosks.every((k) => k.isComplete));
console.log("bytes match:", sha256(kiosks[3]!.assemble()) === sha256(update));
```

मूल ने हर टुकड़ा एक बार भेजा; दुकान के अपलिंक ने बारह के बजाय अपडेट की एक कॉपी ढोई। तीन विवरण इसे एक खिलौने के बजाय एक वास्तविक P2P डिज़ाइन बनाते हैं। हर पीयर एक ही कोड चलाता है और दोनों भूमिकाएँ निभाता है। पीयर हर टुकड़े को मैनिफ़ेस्ट के विरुद्ध सत्यापित करते हैं, इसलिए एक दूषित या शत्रुतापूर्ण कियोस्क दूसरों को ज़हर नहीं दे सकता। और अप्राप्य पड़ोसी चुपचाप दृश्य से बाहर हो जाते हैं, इसलिए churn सिस्टम को तोड़ने के बजाय धीरे-धीरे घटाता है। एक प्रोडक्शन सिस्टम सदस्यता के लिए [गॉसिप प्रसार](../गॉसिप-प्रसार/) जोड़ेगा, ताकि कियोस्क यहाँ हार्ड-कोड किए गए पूर्ण जाल के बिना एक-दूसरे के बारे में सीखें।

## कब उपयोग करें

- एक ही सामग्री की माँग अचानक और व्यापक है, और आप चाहते हैं कि क्षमता उपभोक्ताओं की संख्या के साथ बढ़े: सॉफ़्टवेयर अपडेट, मीडिया वितरण, बड़े डेटासेट साझा करना।
- प्रतिभागियों के पास किनारे पर अतिरिक्त संसाधन हैं और वे एक-दूसरे तक पहुँच योग्य हैं।
- किसी एक पक्ष को सिस्टम का मालिक, नियंत्रक, या उसे बंद करने में सक्षम नहीं होना चाहिए, उदाहरण के लिए विकेंद्रीकृत लेजर या सेंसरशिप-प्रतिरोधी प्रकाशन में।
- निकट प्रतिभागियों के बीच कम विलंब एक केंद्रीय सर्वर तक राउंड ट्रिप से अधिक मायने रखता है: वॉइस और वीडियो कॉल, मल्टीप्लेयर सेशन, स्थानीय सहयोग।
- सिस्टम को किसी भी अकेले नोड, मूल स्रोत सहित, के ऑफ़लाइन होने पर काम करते रहना है।

## कब उपयोग न करें

- आपको साझा डेटा पर एक अकेला आधिकारिक उत्तर, सख़्त संगति, या ट्रांज़ैक्शन चाहिए। प्रतिकृति के साथ एक केंद्रीय सर्वर, जैसा [क्लाइंट-सर्वर आर्किटेक्चर](../क्लाइंट-सर्वर-आर्किटेक्चर/) में, कहीं सरल है।
- प्रतिभागी कम, स्थिर और अच्छी तरह सुसज्जित हैं। एक सर्वर वह लोड आसानी से संभालता है।
- आपको ठीक-ठीक नियंत्रित करना है कि कौन क्या डेटा देखता है और हर पहुँच का ऑडिट करना है। डेटा उन पीयर तक फैलता है जिन्हें आपने नहीं चुना।
- डिवाइस बैटरी-चालित या मीटर्ड कनेक्शन पर हैं, और उपयोगकर्ता अपने संसाधनों के दूसरों के लिए उपयोग पर आपत्ति करेंगे।
- आपकी टीम एक ऐसे सिस्टम को डीबग करने का ख़र्च नहीं उठा सकती जिसकी स्टेट हज़ारों ऐसी मशीनों में फैली है जिन्हें वह संचालित नहीं करती।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्षमता प्रतिभागियों की संख्या के साथ बढ़ती है | खोज, रूटिंग और NAT traversal महत्वपूर्ण जटिलता जोड़ते हैं |
| विफलता या नियंत्रण का कोई अकेला बिंदु नहीं | कोई अकेला प्राधिकारी नहीं, इसलिए संगति कमज़ोर या महँगी है |
| किनारे पर निष्क्रिय संसाधनों का उपयोग करता है, केंद्रीय लागत घटाते हुए | सुरक्षा कठिन है: पीयर झूठ बोल सकते हैं, मुफ़्तख़ोरी कर सकते हैं, या बाढ़ ला सकते हैं (Sybil हमले) |
| churn और मूल स्रोत के खोने से बचा रहता है | प्रदर्शन असमान और अनुमान लगाने में कठिन है |
| निकट पीयर के बीच छोटे रास्ते | निगरानी, डीबग, अपग्रेड और शासन करना कठिन |
| बंद करने और सेंसरशिप के प्रति प्रतिरोधी | डेटा रिले करने वाले प्रतिभागियों के लिए कानूनी और गोपनीयता जोखिम |

केंद्रीय तनाव विकेंद्रीकरण और नियंत्रण के बीच है। सर्वर हटाना बाधा, विफलता का अकेला बिंदु, और लागत केंद्र हटाता है, और यह वह एक जगह भी हटाता है जहाँ आप नियम लागू कर सकते थे, सब कुछ देख सकते थे, और चीज़ें ठीक कर सकते थे। कई सफल सिस्टम एक संकर पर टिकते हैं: विश्वास (हस्ताक्षरित मैनिफ़ेस्ट, पहचान, बूटस्ट्रैपिंग) के लिए एक पतला केंद्रीय तत्व और थोक काम के लिए पीयर। पूछें कि किस काम को वास्तव में एक केंद्र की ज़रूरत है और केवल उसे रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **विश्वास को पीयर के बाहर टिकाएँ।** मैनिफ़ेस्ट पर हस्ताक्षर करें या सामग्री-संबोधित आइडेंटिफ़ायर (हैश ही नाम है) उपयोग करें ताकि कोई भी पीयर किसी भी दूसरे से डेटा सत्यापित कर सके।
- **NAT और फ़ायरवॉल के लिए योजना बनाएँ।** ICE (Interactive Connectivity Establishment, RFC 8445) जैसी एक मानक [NAT traversal](https://en.wikipedia.org/wiki/NAT_traversal) तकनीक का उपयोग करें, और उन पीयर के लिए रिले दें जो सीधे नहीं जुड़ सकते।
- **किसी तरह बूटस्ट्रैप करें।** एक नए पीयर को शुरू करने के लिए कम से कम एक पता चाहिए: सीड नोड की एक सूची, एक ट्रैकर, स्थानीय नेटवर्क खोज, या एक DNS नाम।
- **प्रस्थान पहचानें।** एक [हार्टबीट](../हार्टबीट/) या विफल-रिक्वेस्ट निष्कासन का उपयोग करें ताकि मृत पीयर दृश्य छोड़ दें।
- **जब आपको लुकअप चाहिए तो डेटा निश्चित रूप से रखें।** [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/), DHT का आधार, हर की को निकट पीयर को सौंपता है और पीयर के जुड़ने या छोड़ने पर फेरबदल सीमित करता है।
- **पीयर लिखें तो टकराव की अपेक्षा करें।** परिवर्तनशील साझा डेटा के लिए, समवर्ती अपडेट पहचानने के लिए एक [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/) के साथ [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/) का उपयोग करें, या उन्हें स्वचालित रूप से मिलाने के लिए एक [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/)।
- **मुफ़्तख़ोरी को हतोत्साहित करें।** BitTorrent की tit-for-tat choking अपलोड करने वाले पीयर को पुरस्कृत करती है; किसी प्रोत्साहन के बिना, कई पीयर केवल उपभोग करते हैं।
- **churn के साथ टेस्ट करें।** बड़ी संख्या में पीयर के जुड़ने, छोड़ने और झूठ बोलने का सिमुलेशन करें; एक स्थिर नेटवर्क के तहत सहीपन बहुत कम साबित करता है।

## ज्ञात उपयोग

- BitTorrent पीयर के बीच टुकड़ों का आदान-प्रदान करके फ़ाइलें वितरित करता है, खोज के लिए ट्रैकर या एक Kademlia-आधारित DHT के साथ।
- IPFS (InterPlanetary File System) एक DHT का उपयोग करके पीयर में सामग्री-संबोधित डेटा संग्रहीत और पुनर्प्राप्त करता है।
- Bitcoin और कई दूसरे ब्लॉकचेन बिना केंद्रीय सर्वर के एक पीयर-टू-पीयर नेटवर्क पर ट्रांज़ैक्शन और ब्लॉक प्रसारित करते हैं।
- WebRTC ब्राउज़र को सीधे ऑडियो, वीडियो और डेटा का आदान-प्रदान करने देता है, सर्वर का उपयोग केवल सिग्नलिंग और ज़रूरत पड़ने पर रिले के लिए करते हुए।
- Windows Delivery Optimization स्थानीय नेटवर्क या इंटरनेट पर दूसरे PC से Windows अपडेट ला सकता है।
- Amazon का Dynamo और Apache Cassandra gossip-आधारित सदस्यता के साथ सममित, पीयर-जैसे भंडारण नोड का उपयोग करते हैं।

## संबंधित पैटर्न

- [क्लाइंट-सर्वर आर्किटेक्चर](../क्लाइंट-सर्वर-आर्किटेक्चर/): एक केंद्रीय प्राधिकारी के साथ असममित विकल्प; अधिकांश P2P सिस्टम बूटस्ट्रैपिंग या विश्वास के लिए इससे थोड़ा उधार लेते हैं।
- [गॉसिप प्रसार](../गॉसिप-प्रसार/): पीयर एक केंद्रीय रजिस्ट्री के बिना सदस्यता और स्टेट कैसे फैलाते हैं।
- [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/): distributed hash tables के पीछे की प्लेसमेंट योजना।
- [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/): पीयर-शैली की प्रतिकृति जहाँ कोई भी नोड लेखन स्वीकार करता है।
- [कॉन्फ़्लिक्ट-फ़्री रेप्लिकेटेड डेटा टाइप](../कॉन्फ़्लिक्ट-फ़्री-रेप्लिकेटेड-डेटा-टाइप/): डेटा टाइप जिन्हें पीयर स्वतंत्र रूप से अपडेट और बिना समन्वय के मिला सकते हैं।
- [वर्ज़न वेक्टर](../वर्ज़न-वेक्टर/): अलग पीयर पर किए गए अपडेट के बीच कार्य-कारण ट्रैक करता है।
- [हार्टबीट](../हार्टबीट/): उन पीयर का पता लगाता है जो छोड़ गए हैं या विफल हुए हैं।
- [ब्रोकर](../ब्रोकर/): हर रिक्वेस्ट को एक मध्यस्थ के ज़रिए रूट करता है, जबकि पीयर एक-दूसरे को खोज लेने के बाद सीधे बात करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- G. Camarillo (संपादक) और IAB, “Peer-to-Peer (P2P) Architecture: Definition, Taxonomies, Examples, and Applicability”, RFC 5694, IETF, 2009। <https://www.rfc-editor.org/rfc/rfc5694>
- Petar Maymounkov और David Mazières, “Kademlia: A Peer-to-peer Information System Based on the XOR Metric”, International Workshop on Peer-to-Peer Systems (IPTPS), 2002। <https://pdos.csail.mit.edu/~petar/papers/maymounkov-kademlia-lncs.pdf>
- Ion Stoica, Robert Morris, David Karger, M. Frans Kaashoek और Hari Balakrishnan, “Chord: A Scalable Peer-to-peer Lookup Service for Internet Applications”, ACM SIGCOMM, 2001। <https://doi.org/10.1145/383059.383071>
- Bram Cohen, “The BitTorrent Protocol Specification”, BEP 3। <https://www.bittorrent.org/beps/bep_0003.html>
- Satoshi Nakamoto, “Bitcoin: A Peer-to-Peer Electronic Cash System”, 2008। <https://bitcoin.org/bitcoin.pdf>
- A. Keranen, C. Holmberg और J. Rosenberg, “Interactive Connectivity Establishment (ICE): A Protocol for Network Address Translator (NAT) Traversal”, RFC 8445, IETF, 2018। <https://www.rfc-editor.org/rfc/rfc8445>
- Andrew S. Tanenbaum और Maarten van Steen, *Distributed Systems: Principles and Paradigms*, दूसरा संस्करण, Pearson Prentice Hall, 2007। अध्याय 2 संरचित, असंरचित और संकर पीयर-टू-पीयर आर्किटेक्चर कवर करता है।
- Wikipedia, “Peer-to-peer”। <https://en.wikipedia.org/wiki/Peer-to-peer>
