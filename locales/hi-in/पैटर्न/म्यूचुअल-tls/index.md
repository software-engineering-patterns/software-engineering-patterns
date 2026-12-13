---
title: म्यूचुअल TLS
slug: म्यूचुअल-tls
category: security
kind: pattern
summary: एक TLS connection के दोनों छोरों से X.509 certificates प्रस्तुत और सत्यापित करवाएँ, ताकि server अनुरोध का एक भी byte पढ़ने से पहले जान ले कि कौन सा workload कॉल कर रहा है।
aliases:
  - पारस्परिक टीएलएस
  - म्यूचुअल टीएलएस
  - एमटीएलएस
  - द्वि-मार्गी टीएलएस
  - टीएलएस क्लाइंट प्रमाणीकरण
  - पारस्परिक प्रमाणीकरण
  - Mutual TLS
  - mTLS
  - Two-Way TLS
  - TLS Client Authentication
  - Mutual Authentication
tags:
  - authentication
  - transport-security
  - zero-trust
  - service-to-service
related:
  - ज़ीरो-ट्रस्ट-आर्किटेक्चर
  - सर्विस-मेश
  - साइडकार
  - api-की
  - एक्सेस-टोकन
  - सीक्रेट-मैनेजमेंट
  - गेटवे-ऑफ़लोडिंग
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
---
# म्यूचुअल TLS

## सारांश

सामान्य [Transport Layer Security](https://en.wikipedia.org/wiki/Transport_Layer_Security) (TLS) में, केवल server एक certificate से अपनी पहचान सिद्ध करता है। mutual TLS (mTLS) में, client भी एक certificate प्रस्तुत करता है और handshake के दौरान सिद्ध करता है कि उसके पास मेल खाने वाली private key है। तब server एक cryptographic पहचान से कॉल करने वाले workload को प्रमाणित और अधिकृत कर सकता है, बिना किसी साझा secret के तार पार किए।

## अन्य नाम

एमटीएलएस (mTLS), द्वि-मार्गी टीएलएस (two-way TLS), टीएलएस क्लाइंट प्रमाणीकरण (TLS client authentication), client certificate प्रमाणीकरण। यह [mutual authentication](https://en.wikipedia.org/wiki/Mutual_authentication) का एक विशिष्ट मामला है।

## उद्देश्य

एक connection के दोनों पक्षों को ऐसी keys से प्रमाणित करें जो कभी अपने स्वामियों को नहीं छोड़तीं, ताकि केवल ज्ञात workloads एक-दूसरे से बात कर सकें, और प्राधिकरण के लिए उपयोग की गई पहचान स्वयं encrypted चैनल से बँधी हो।

## समस्या

आपकी भुगतान सर्विस एक cluster में चालीस दूसरी सर्विसों के साथ चलती है। आज यह आंतरिक network पर आने वाले किसी भी अनुरोध पर भरोसा करती है, क्योंकि “केवल हमारी सर्विसें इस तक पहुँच सकती हैं”। फिर एक marketing analytics container में एक भेद्यता एक हमलावर को cluster के अंदर एक shell देती है। वहाँ से, वे भुगतान सर्विस के आंतरिक refund endpoint को सीधे कॉल करते हैं। कुछ उन्हें नहीं रोकता, क्योंकि network ही एकमात्र जाँच थी।

आप सर्विसों के बीच साझा API keys जोड़ने की कोशिश करते हैं। अब environment variables में सैकड़ों दीर्घकालिक secrets हैं, एक key रखने वाली हर सर्विस उस key के स्वामी का प्रतिरूपण कर सकती है, keys शायद ही कभी घुमाई जाती हैं क्योंकि rotation का मतलब समन्वित redeploys है, और एक log से पकड़ी key कहीं से भी काम करती है। आपके पास अभी भी “यह वास्तव में कौन सा workload है?” का कोई मज़बूत उत्तर नहीं।

आप चाहते हैं कि हर workload की अपनी पहचान हो, एक private key से सिद्ध जिसे वह कभी कहीं नहीं भेजता, स्वचालित रूप से घुमाई गई, और हर connection पर जाँची गई।

## संदर्भ और प्रभावी कारक

- **network एक भरोसे की सीमा नहीं है।** एक समझौता किए workload के बाद पार्श्व गति वास्तविक breaches में सामान्य पथ है। [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/) मानता है कि हमलावर पहले से अंदर है।
- **bearer secrets को फिर से चलाया जा सकता है।** हर अनुरोध पर भेजा एक token या key पारगमन में, logs से, या memory dumps से चुराया जा सकता है, और फिर कहीं और उपयोग किया जा सकता है।
- **encryption पहले से ज़रूरी है।** सर्विसों के बीच traffic व्यक्तिगत और भुगतान डेटा ले जाता है, इसलिए आप वैसे भी TLS तैनात कर रहे हैं।
- **certificates समाप्त होते हैं और उन्हें घुमाना होता है।** छोटे जीवनकाल एक चुराई key से क्षति सीमित करते हैं लेकिन पूरी तरह स्वचालित जारी करने और पुनः लोड करने की माँग करते हैं।
- **एक PKI चलाना कठिन है।** एक [public key infrastructure](https://en.wikipedia.org/wiki/Public_key_infrastructure) को एक संरक्षित root, जारी करना, निरस्तीकरण या छोटे जीवनकाल, और निगरानी चाहिए।
- **कुछ hops end-to-end TLS तोड़ते हैं।** TLS समाप्त करने वाले load balancers और gateways client certificate देखते हैं; उनके पीछे की सर्विसें नहीं देखतीं, जब तक पहचान सुरक्षित रूप से आगे न भेजी जाए।

## समाधान

हर workload को आपके नियंत्रण वाले एक निजी [certificate authority](https://en.wikipedia.org/wiki/Certificate_authority) (CA) द्वारा जारी एक [X.509](https://en.wikipedia.org/wiki/X.509) certificate दें। certificate workload का नाम देता है, उदाहरण के लिए subject alternative name में एक SPIFFE ID के साथ जैसे `spiffe://prod.example.com/ns/payments/sa/refund-worker`। हर server को एक client certificate माँगने, उन connections को अस्वीकार करने जिनका certificate आपके CA तक श्रृंखला नहीं बनाता, और फिर peer को उसके certificate में पहचान द्वारा अधिकृत करने के लिए configure करें। हर client को अपना certificate प्रस्तुत करने और server वाले को सामान्य तरीक़े से सत्यापित करने के लिए configure करें।

TLS 1.3 handshake (RFC 8446) के दौरान, server एक CertificateRequest भेजता है; client अपने certificate और एक CertificateVerify संदेश के साथ उत्तर देता है, handshake transcript पर अपनी private key से बनाया एक हस्ताक्षर। वह हस्ताक्षर इस विशिष्ट connection के लिए key का कब्ज़ा सिद्ध करता है, इसलिए अकेला एक पकड़ा certificate बेकार है।

प्रतिभागी हैं:

- **Certificate authority**: workload की पहचान सत्यापित करने के बाद अल्पकालिक workload certificates जारी करता है (एक Kubernetes service account जैसे platform attestation के ज़रिए)।
- **Workload पहचान agent**: workload को certificates और keys लाता, नवीनीकृत करता, और देता है, ताकि private keys स्थानीय रूप से उत्पन्न हों और कभी इधर-उधर कॉपी न हों।
- **Client workload**: अपना certificate प्रस्तुत करता है और server वाला सत्यापित करता है।
- **Server workload**: एक client certificate माँगता है, श्रृंखला सत्यापित करता है, पहचान निकालता है, और एक प्राधिकरण policy लागू करता है।
- **प्राधिकरण policy**: [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) का अनुसरण करते हुए, client पहचानों को इस पर map करती है कि वे क्या कॉल कर सकते हैं।

mTLS “यह कौन सा workload है?” का उत्तर देता है। यह, अपने आप, “किस उपयोगकर्ता की ओर से?” का उत्तर नहीं देता। उसके लिए, mTLS चैनल के अंदर एक [एक्सेस टोकन](../एक्सेस-टोकन/) ले जाएँ। RFC 8705 और आगे जाता है और OAuth access tokens को client certificate से बाँधता है, ताकि एक चुराया token मेल खाने वाली private key के बिना उपयोग न किया जा सके।

## संरचना

```mermaid
sequenceDiagram
    participant CA as Internal CA
    participant Agent as Identity agent
    participant Client as refund-worker
    participant Server as payments-api
    Agent->>CA: attest workload, request certificate
    CA-->>Agent: short-lived certificate (24 h)
    Agent-->>Client: certificate and key
    Client->>Server: ClientHello
    Server-->>Client: server certificate, CertificateRequest
    Client->>Server: client certificate, CertificateVerify (signature)
    Server->>Server: verify chain to CA, extract SPIFFE ID, check policy
    Client->>Server: POST /refunds (encrypted)
    Server-->>Client: 201 or 403
```

एक पहचान agent आंतरिक CA से हर workload के लिए एक अल्पकालिक certificate प्राप्त करता है। जब refund worker जुड़ता है, तो दोनों पक्ष certificates का आदान-प्रदान करते हैं और handshake के अंदर key कब्ज़ा सिद्ध करते हैं। भुगतान API client की श्रृंखला सत्यापित करती है, certificate से workload पहचान पढ़ती है, और केवल तब तय करती है कि क्या यह पहचान इस endpoint को कॉल कर सकती है।

## उदाहरण

यह TypeScript server आंतरिक CA से client certificates माँगता है, certificate में SPIFFE ID को प्रति route एक allowlist पर map करता है, और जब पहचान agent उन्हें घुमाता है तो disk से certificates फिर से लोड करता है।

```typescript
import { readFileSync, watch } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:https";
import type { TLSSocket } from "node:tls";

const CERT_DIR = "/var/run/identity";

function tlsMaterial() {
  return {
    key: readFileSync(`${CERT_DIR}/svc.key`),
    cert: readFileSync(`${CERT_DIR}/svc.crt`),
    ca: readFileSync(`${CERT_DIR}/bundle.crt`), // internal CA only, not public roots
  };
}

// Which workload identities may call which routes.
const POLICY: Record<string, readonly string[]> = {
  "POST /v1/refunds": ["spiffe://prod.example.com/ns/payments/sa/refund-worker"],
  "GET /v1/payments": [
    "spiffe://prod.example.com/ns/payments/sa/refund-worker",
    "spiffe://prod.example.com/ns/orders/sa/checkout",
  ],
};

function peerIdentity(req: IncomingMessage): string | null {
  const socket = req.socket as TLSSocket;
  if (!socket.authorized) return null;
  const san = socket.getPeerCertificate().subjectaltname ?? "";
  const uris = san.split(", ").filter((entry) => entry.startsWith("URI:spiffe://"));
  return uris.length === 1 ? uris[0].slice("URI:".length) : null; // exactly one identity
}

function handle(req: IncomingMessage, res: ServerResponse) {
  const caller = peerIdentity(req);
  const route = `${req.method} ${req.url?.split("?")[0]}`;
  const allowed = POLICY[route];

  if (!caller) {
    res.writeHead(401).end();
    return;
  }
  if (!allowed?.includes(caller)) {
    console.warn(JSON.stringify({ event: "authz.denied", caller, route }));
    res.writeHead(403).end();
    return;
  }
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ ok: true, caller }));
}

const server = createServer(
  {
    ...tlsMaterial(),
    requestCert: true,         // ask every client for a certificate
    rejectUnauthorized: true,  // fail the handshake if it does not chain to our CA
    minVersion: "TLSv1.3",
  },
  handle,
);

// Certificates live for hours; pick up renewed files without restarting.
let reloadTimer: NodeJS.Timeout | undefined;
watch(CERT_DIR, () => {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => server.setSecureContext(tlsMaterial()), 500);
});

server.listen(8443);
```

कॉल करने वाला पक्ष एक agent के ज़रिए अपना certificate प्रस्तुत करता है और server को उसी आंतरिक CA bundle के विरुद्ध सत्यापित करता है। `servername` को स्थिर करना hostname सत्यापन को स्पष्ट बनाता है।

```typescript
import { Agent, request } from "node:https";
import { readFileSync } from "node:fs";

const agent = new Agent({
  key: readFileSync("/var/run/identity/svc.key"),
  cert: readFileSync("/var/run/identity/svc.crt"),
  ca: readFileSync("/var/run/identity/bundle.crt"),
  minVersion: "TLSv1.3",
  keepAlive: true,
});

export function requestRefund(paymentId: string, amountCents: number): Promise<number> {
  const body = JSON.stringify({ paymentId, amountCents });
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: "payments-api.payments.svc",
        servername: "payments-api.payments.svc",
        port: 8443,
        path: "/v1/refunds",
        method: "POST",
        agent,
        headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body) },
      },
      (res) => {
        res.resume();
        res.on("end", () => resolve(res.statusCode ?? 0));
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}
```

दो विकल्प मायने रखते हैं। server केवल आंतरिक CA bundle पर भरोसा करता है, कभी सार्वजनिक वेब roots पर नहीं; अन्यथा एक सार्वजनिक CA से certificate वाला कोई भी जुड़ सकता था। और प्राधिकरण common name के बजाय subject alternative name से पूरी workload पहचान उपयोग करता है, जो इस उद्देश्य के लिए अस्पष्ट और अप्रचलित है। production में, एक दीर्घकालिक client agent को भी फिर से बनाना होगा जब उसका certificate घूमता है; एक [सर्विस मेश](../सर्विस-मेश/) sidecar उस चिंता को application कोड से पूरी तरह हटा देता है।

## कब उपयोग करें

- एक platform के अंदर सर्विस-से-सर्विस traffic जहाँ आप हर hop पर workload पहचान और encryption चाहते हैं, एक zero trust मुद्रा के हिस्से के रूप में।
- व्यवसाय-से-व्यवसाय APIs जहाँ साझेदार certificates प्रबंधित कर सकते हैं, उदाहरण के लिए open banking और भुगतान networks।
- क्षेत्र में devices (IoT sensors, point-of-sale terminals) जो निर्माण या नामांकन पर एक certificate प्राप्त करते हैं।
- OAuth deployments जिन्हें sender-constrained tokens चाहिए, tokens को एक client certificate से बाँधने के लिए RFC 8705 उपयोग करते हुए।
- डेटाबेस, message brokers, और caches से connections जो certificate-आधारित client प्रमाणीकरण का समर्थन करते हैं।

## कब उपयोग न करें

- सामान्य उपयोगकर्ताओं वाले browser-आधारित applications के लिए। browsers में client certificates की उपयोगिता ख़राब है; इसके बजाय [मल्टी-फ़ैक्टर ऑथेंटिकेशन](../मल्टी-फ़ैक्टर-ऑथेंटिकेशन/) के साथ sessions उपयोग करें।
- कई छोटे, स्वतंत्र उपभोक्ताओं वाली सार्वजनिक APIs के लिए जो certificate जीवनचक्र tooling नहीं चला सकते। [API की](../api-की/) या OAuth client credentials अपनाने में कहीं आसान हैं।
- जब आपके पास जारी करने और rotation के लिए कोई स्वचालन नहीं है। एक-वर्ष जीवनकाल वाले हाथ से प्रबंधित certificates समाप्त होने पर outages पैदा करते हैं और चोरी होने पर कमज़ोर सुरक्षा देते हैं।
- एकमात्र प्राधिकरण परत के रूप में जब कॉलें अंतिम उपयोगकर्ताओं के लिए कार्य करती हैं। mTLS कॉल करने वाली सर्विस को पहचानता है, व्यक्ति को नहीं; उपयोगकर्ता संदर्भ ले जाने वाले tokens जोड़ें।
- जब TLS एक मध्यस्थ पर समाप्त होता है जिसे आप client पहचान को सुरक्षित रूप से सत्यापित और आगे भेजने के लिए configure नहीं कर सकते।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कब्ज़े का प्रमाण: एक चुराया certificate private key के बिना बेकार है | एक PKI चाहिए: CA सुरक्षा, जारी करना, rotation, trust bundle वितरण |
| तार पर भेजे या configuration में संग्रहीत कोई साझा secrets नहीं | certificate समाप्ति outages का एक क्लासिक कारण है |
| एक तंत्र में encryption और प्रमाणीकरण | handshake विफलताओं को debug करना एक 401 पढ़ने से कठिन है |
| कोई भी अनुरोध bytes application कोड तक पहुँचने से पहले पहचान जाँची जाती है | TLS-समाप्त करने वाले proxies end-to-end पहचान तोड़ते हैं जब तक सावधानी से configured न हों |
| अल्पकालिक certificates key चोरी के विस्फोट क्षेत्र को सीमित करते हैं | workloads को पहचानता है, उपयोगकर्ताओं को नहीं; उपयोगकर्ता संदर्भ के लिए अभी भी tokens चाहिए |

केंद्रीय तनाव शक्ति बनाम परिचालन बोझ है। mTLS आपको लगभग सबसे मज़बूत व्यावहारिक सर्विस पहचान देता है, लेकिन केवल अगर certificates अल्पकालिक हों और स्वचालित रूप से घुमाए जाएँ, और वह स्वचालन बनाने या अपनाने के लिए एक वास्तविक सिस्टम है। जो टीमें इसके बिना mTLS अपनाती हैं वे passwords की तरह इधर-उधर कॉपी किए दीर्घकालिक certificates के साथ समाप्त होती हैं, जो उन्हें एक API key की सुरक्षा के साथ एक PKI की लागत देता है। अगर आप स्वचालित नहीं कर सकते, तो एक mesh या एक platform पहचान सिस्टम से शुरू करें जो इसे आपके लिए करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जीवनचक्र को स्वचालित करें।** SPIFFE/SPIRE, cert-manager, या एक service mesh के अंतर्निहित CA जैसा एक workload पहचान सिस्टम उपयोग करें। घंटों या दिनों में मापे certificate जीवनकाल का लक्ष्य रखें।
- **एक समर्पित trust bundle उपयोग करें।** client certificates के लिए केवल अपने आंतरिक CA (और उसके rotation उत्तराधिकारी) पर भरोसा करें। CA rotation के दौरान पुराने और नए दोनों roots प्रकाशित करें।
- **subject alternative name पर अधिकृत करें।** सटीक URI या DNS SANs मिलाएँ। शून्य या कई workload पहचानों वाले certificates अस्वीकार करें।
- **समाप्ति को जान-बूझकर संभालें।** अगर एक gateway mTLS समाप्त करता है, तो उससे सत्यापित पहचान को एक header में आगे भिजवाएँ जिसे वह हर अनुरोध पर अधिलेखित करता है, और backend से वह header केवल gateway से स्वीकार करवाएँ, आदर्श रूप से एक और mTLS hop पर। यह [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/) का एक रूप है।
- **private keys सुरक्षित करें।** उन्हें workload पर उत्पन्न करें, उन्हें memory या एक tmpfs volume में रखें, और उन्हें कभी images या Git में न डालें। दीर्घकालिक CA keys एक hardware security module में होती हैं, [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) के ज़रिए प्रबंधित।
- **समाप्ति पर नज़र रखें।** हर certificate के शेष जीवनकाल को एक metric के रूप में export करें और शून्य तक पहुँचने से काफ़ी पहले alert करें।
- **विफलता पथ परखें।** integration tests को सिद्ध करना चाहिए कि कोई certificate नहीं, एक समाप्त certificate, एक दूसरे CA से certificate, और एक वैध लेकिन अनधिकृत पहचान सभी अस्वीकार किए जाते हैं।

## ज्ञात उपयोग

- इस्टियो और Linkerd meshed workloads के बीच mTLS स्वचालित रूप से सक्षम करते हैं, अपने CAs के ज़रिए workload certificates जारी और घुमाते हुए।
- स्पिफ़ी एक मानक workload पहचान स्वरूप (SPIFFE IDs और SVIDs) परिभाषित करता है, और SPIRE इसका संदर्भ कार्यान्वयन है।
- एनवॉय proxy client certificate सत्यापन, SAN मिलान, और upstreams को client certificate विवरण आगे भेजने का समर्थन करता है।
- अमेज़न API Gateway और Azure API Management सार्वजनिक APIs पर client प्रमाणीकरण के लिए mutual TLS का समर्थन करते हैं।
- कुबेरनेटीज़ स्वयं API server पर kubelet और administrator प्रमाणीकरण के लिए client certificates उपयोग करता है।

## संबंधित पैटर्न

- [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/): व्यापक मॉडल; mTLS workload प्रमाणीकरण के लिए इसका सामान्य तंत्र है।
- [सर्विस मेश](../सर्विस-मेश/): mTLS, certificate rotation, और पहचान-आधारित policy को application कोड से बाहर ले जाता है।
- [साइडकार](../साइडकार/): वह deployment आकार जो एक mesh हर workload के बगल में mTLS समाप्त करने और शुरू करने के लिए उपयोग करता है।
- [API की](../api-की/): कब्ज़े के प्रमाण के बिना एक सरल bearer credential; सार्वजनिक उपभोक्ताओं के लिए अच्छा, आंतरिक भरोसे के लिए कमज़ोर।
- [एक्सेस टोकन](../एक्सेस-टोकन/): एक mTLS चैनल के ज़रिए उपयोगकर्ता और scope संदर्भ ले जाता है, वैकल्पिक रूप से RFC 8705 के अनुसार certificate से बँधा।
- [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/): किनारे पर client mTLS समाप्त करना और सत्यापित पहचान आगे भेजना।
- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): CA keys और उन दुर्लभ दीर्घकालिक private keys को सुरक्षित करता है जिनसे आप बच नहीं सकते।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): वह कारण कि policy हर पहचान को routes के सबसे संकीर्ण समूह पर map करती है।

## संदर्भ और आगे पढ़ने के लिए

- B. Campbell, J. Bradley, N. Sakimura, और T. Lodderstedt, “OAuth 2.0 Mutual-TLS Client Authentication and Certificate-Bound Access Tokens”, RFC 8705, IETF, 2020। <https://www.rfc-editor.org/rfc/rfc8705>
- E. Rescorla, “The Transport Layer Security (TLS) Protocol Version 1.3”, RFC 8446, IETF, 2018। <https://www.rfc-editor.org/rfc/rfc8446>
- D. Cooper और अन्य, “Internet X.509 Public Key Infrastructure Certificate and Certificate Revocation List (CRL) Profile”, RFC 5280, IETF, 2008। <https://www.rfc-editor.org/rfc/rfc5280>
- Scott Rose, Oliver Borchert, Stu Mitchell, और Sean Connelly, *Zero Trust Architecture*, NIST SP 800-207, 2020। <https://doi.org/10.6028/NIST.SP.800-207>
- SPIFFE project, “SPIFFE Overview”। <https://spiffe.io/docs/latest/spiffe-about/overview/>
- Istio दस्तावेज़ीकरण, “Security” अवधारणाएँ। <https://istio.io/latest/docs/concepts/security/>
- OWASP Cheat Sheet Series, “Transport Layer Security Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html>
- Amazon Web Services, “Mutual TLS authentication for REST APIs in API Gateway”। <https://docs.aws.amazon.com/apigateway/latest/developerguide/rest-api-mutual-tls.html>
- Envoy दस्तावेज़ीकरण, “TLS” architecture अवलोकन। <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/security/ssl>
- Wikipedia, “Mutual authentication”। <https://en.wikipedia.org/wiki/Mutual_authentication>
