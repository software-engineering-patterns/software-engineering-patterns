---
title: इनर सोर्स
slug: इनर-सोर्स
category: organizational
kind: pattern
summary: एक कंपनी के अंदर open source सहयोग प्रथाएँ लागू करें, ताकि कोई भी engineer दूसरी टीम के कोड को खोज, पढ़, और उसमें योगदान दे सके जबकि वह टीम इसके लिए जवाबदेह रहे।
aliases:
  - इनर सोर्स
  - आंतरिक ओपन सोर्स
  - कॉर्पोरेट ओपन सोर्स
  - Inner Source
  - InnerSource
  - Internal open source
tags:
  - collaboration
  - open-source
  - code-ownership
  - developer-experience
related:
  - सामूहिक-कोड-स्वामित्व
  - कोड-रिव्यू
  - प्लेटफ़ॉर्म-टीम
  - कम्युनिटी-ऑफ़-प्रैक्टिस
  - कॉनवे-का-नियम
  - नॉट-इन्वेंटेड-हियर
  - पहिये-का-पुनराविष्कार
  - डॉक्स-ऐज़-कोड
---
# इनर सोर्स

## सारांश

inner source [open source](https://en.wikipedia.org/wiki/Open-source_software_development) projects की कार्य आदतों को एक संगठन की दीवारों के अंदर लाता है। repositories हर engineer को दृश्यमान हैं, एक टीम जिसे दूसरी टीम के घटक में एक बदलाव चाहिए वह एक अनुरोध दर्ज करने और प्रतीक्षा करने के बजाय इसे एक pull request के रूप में प्रस्तावित कर सकती है, और स्वामी टीम प्रकाशित नियमों के अनुसार योगदानों की समीक्षा और merge करती है। स्वामित्व स्पष्ट रहता है; केवल योगदान करने की क्षमता खोली जाती है।

## अन्य नाम

इनरसोर्स (InnerSource, वह वर्तनी जो InnerSource Commons समुदाय उपयोग करता है); आंतरिक ओपन सोर्स (internal open source); कॉर्पोरेट ओपन सोर्स (corporate open source)।

## उद्देश्य

जवाबदेही छोड़े बिना “केवल स्वामी टीम इस कोड को बदल सकती है” की अड़चन हटाएँ, ताकि साझा घटक अपने users की ज़रूरतों की गति से सुधरें और दोहराए कार्यान्वयन कंपनी में बढ़ना बंद करें।

## समस्या

एक retailer के पास finance platform टीम के स्वामित्व वाली एक साझा tax-गणना library है। checkout टीम को marketplace विक्रेताओं के लिए एक नए tax नियम का समर्थन करने के लिए इसकी ज़रूरत है। वे एक अनुरोध दर्ज करते हैं। finance platform टीम सहमत है कि यह समझ में आता है और इसे छह अन्य टीमों के अनुरोधों के पीछे अपने backlog में रखती है; अनुमान दो तिमाहियाँ है।

checkout टीम के पास एक launch तारीख़ है। वे library को अपनी repository में copy करते हैं, नियम जोड़ते हैं, और ship करते हैं। एक वर्ष बाद कंपनी में tax library के चार forks हैं, हर एक अलग bug सुधारों के साथ, उनमें से दो एक rounding किनारे मामले की अलग गणना करते हैं। एक audit पाता है कि एक ही order पर अलग tax लग सकता है यह इस पर निर्भर करते हुए कि किस channel ने इसे दिया। किसी ने यह परिणाम नहीं चुना। यह एक ऐसे घटक का पूर्वानुमेय परिणाम है जिस पर कई टीमें निर्भर हैं और केवल एक टीम को बदलने की अनुमति है।

विपरीत नीति भी विफल होती है। एक कंपनी जो किसी को भी किसी भी repository में push करने देती है तेज़ बदलाव और कोई जवाबदेही नहीं पाती: एक टीम का एक त्वरित सुधार दूसरी टीम के invariants तोड़ता है, कोई इसकी वास्तविक संदर्भ के साथ समीक्षा नहीं करता, और मूल स्वामी उस कोड के लिए ज़िम्मेदार महसूस करना बंद कर देते हैं जिसे वे अब नियंत्रित नहीं करते।

## संदर्भ और प्रभावी कारक

- **साझा घटकों के स्वामियों से अधिक users हैं।** बदलावों की माँग हमेशा स्वामी टीम की क्षमता से अधिक होती है।
- **प्रतीक्षा forks पैदा करती है।** जब आधिकारिक पथ धीमा है, टीमें copy और संशोधित करती हैं, और प्रतियाँ भटकती हैं। यह आवश्यकता से [पहिये का पुनराविष्कार](../पहिये-का-पुनराविष्कार/) है, अक्सर [नॉट इन्वेंटेड हियर](../नॉट-इन्वेंटेड-हियर/) द्वारा प्रबलित।
- **स्वामित्व स्पष्ट रहना चाहिए।** किसी को घटक की गुणवत्ता, on-call, और roadmap के लिए उत्तर देना होगा।
- **योगदानकर्ताओं में संदर्भ की कमी है।** दूसरी टीम का एक अतिथि घटक का इतिहास, invariants, या परिपाटियाँ नहीं जानता।
- **योगदान मेज़बान को खर्च करते हैं।** किसी और के कोड की समीक्षा, मार्गदर्शन, और रखरखाव समय लेता है जो मेज़बान टीम की अपनी योजना में शामिल नहीं था।
- **संगठन संरचना कोड को आकार देती है।** [कॉनवे का नियम](../कॉनवे-का-नियम/) द्वारा, घटक जिन्हें केवल एक टीम बदल सकती है उस टीम की प्राथमिकताओं के इर्द-गिर्द आकार लेते हैं।

## समाधान

उन प्रथाओं को अपनाएँ जो open source projects को एक सुसंगत डिज़ाइन रखते हुए अजनबियों से योगदान स्वीकार करने देती हैं:

- **default रूप से खुला।** स्रोत कोड, issues, डिज़ाइन दस्तावेज़, और roadmaps सभी engineers को दृश्यमान हैं। खोज आधी लड़ाई है: लोग उसमें योगदान नहीं दे सकते जिसे वे नहीं खोज सकते।
- **प्रलेखित योगदान पथ।** हर inner source repository में एक README है जो समझाता है कि घटक क्या करता है और एक CONTRIBUTING file जो समझाती है कि कैसे build, परीक्षण, बदलाव प्रस्तावित, और एक समीक्षा पाएँ। ये “आधार दस्तावेज़ीकरण” files अपने आप में एक InnerSource Commons पैटर्न हैं।
- **भरोसेमंद committers।** मेज़बान टीम के नामित सदस्य (या कहीं और से सिद्ध योगदानकर्ता) अतिथि योगदानों की समीक्षा और merge करते हैं, योगदानकर्ताओं का मार्गदर्शन करते हैं, और घटक के डिज़ाइन की रक्षा करते हैं। InnerSource Commons इस भूमिका को trusted committer कहता है।
- **अतुल्यकालिक, लिखित संचार।** चर्चाएँ issues और pull requests में होती हैं जहाँ भविष्य के योगदानकर्ता उन्हें पढ़ सकते हैं, गलियारे की बातचीत में नहीं।
- **सेवा-स्तरीय अपेक्षाएँ।** मेज़बान एक बताए समय के भीतर योगदानों का उत्तर देने के लिए प्रतिबद्ध है, और योगदानकर्ता merge के बाद एक अवधि के लिए जो योगदान देते हैं उसका समर्थन करने के लिए प्रतिबद्ध हैं (“30-day warranty” पैटर्न)।
- **मान्यता।** दूसरी टीमों के कोड में योगदान प्रदर्शन समीक्षाओं में गिने जाते हैं और मनाए जाते हैं, वरना कोई उन पर समय नहीं बिताएगा।

प्रतिभागी हैं:

- **मेज़बान टीम**: घटक, इसके roadmap, और इसके संचालन की स्वामी है। तय करती है कि क्या स्वीकार करना है।
- **अतिथि योगदानकर्ता**: दूसरी टीम का एक engineer जिसे एक बदलाव चाहिए और इसे करने की पेशकश करता है।
- **भरोसेमंद committer**: समीक्षा, मार्गदर्शन, और merge करता है; मेज़बान और अतिथियों के बीच पुल के रूप में कार्य करता है।
- **घटक का product स्वामी**: मेज़बान टीम के अपने काम को प्राथमिकता देता है और तय करता है कि प्रस्तावित सुविधाएँ घटक की दिशा में फ़िट होती हैं या नहीं।
- **साझा tooling**: search, pull requests, continuous integration, और कोड स्वामित्व नियमों के साथ एक कंपनी-व्यापी कोड hosting platform।

inner source [सामूहिक कोड स्वामित्व](../सामूहिक-कोड-स्वामित्व/) से भिन्न है। सामूहिक स्वामित्व में, एक टीम में हर कोई किसी भी समय उस टीम के कोड के किसी भी हिस्से को बदल सकता है। inner source में, स्वामित्व एक टीम के पास रहता है; अन्य टीमें एक समीक्षित, प्रलेखित पथ के ज़रिए योगदान देती हैं। यह बस सब कुछ एक monorepo में रखने से भी भिन्न है: एक [मोनोरेपो](../मोनोरेपो/) कोड को भौतिक रूप से पहुँच योग्य बनाता है, जबकि inner source उन सामाजिक और प्रक्रियात्मक नियमों के बारे में है जो योगदानों को स्वागत योग्य और सुरक्षित बनाते हैं।

## संरचना

```mermaid
sequenceDiagram
    participant G as Guest contributor (checkout team)
    participant R as Repository (README, CONTRIBUTING)
    participant TC as Trusted committer (finance platform)
    participant CI as Continuous integration
    G->>R: Find component, read contribution guide
    G->>TC: Open issue describing the need
    TC-->>G: Agree on approach, point to the right seams
    G->>R: Open pull request with change and tests
    R->>CI: Build and test
    CI-->>TC: Checks pass
    TC->>G: Review comments
    G->>R: Revise
    TC->>R: Merge and release
    Note over G,TC: Guest supports the change for 30 days after merge
```

अतिथि साझा search के ज़रिए घटक खोजता है, इसकी योगदान मार्गदर्शिका पढ़ता है, और बहुत कोड लिखने से पहले एक issue खोलता है, ताकि प्रयास खर्च होने से पहले दृष्टिकोण पर सहमति हो। भरोसेमंद committer सही विस्तार बिंदुओं की ओर इशारा करता है, स्वचालित जाँचें पास होने पर pull request की समीक्षा करता है, और इसे merge करता है। मेज़बान टीम फिर बदलाव की स्वामी है, एक warranty अवधि के दौरान bugs के लिए अतिथि ज़िम्मेदार।

## उदाहरण

inner source ज़्यादातर संस्कृति है, लेकिन थोड़ा स्वचालन इसके वादों को दृश्यमान रखता है। यह TypeScript job एक GitHub संगठन के विरुद्ध रात में चलता है। `inner-source` topic से tagged हर repository के लिए, यह जाँचता है कि आधार दस्तावेज़ीकरण मौजूद है और मापता है कि अतिथि pull requests (मेज़बान टीम के बाहर के लोगों से) पहली प्रतिक्रिया के लिए कितनी देर प्रतीक्षा करते हैं। यह `fetch` के साथ GitHub REST API उपयोग करता है।

```typescript
const API = "https://api.github.com";

interface Repo { name: string; topics: string[]; archived: boolean }
interface PullRequest {
  number: number;
  created_at: string;
  user: { login: string };
  html_url: string;
}
interface Review { submitted_at: string; user: { login: string } }
interface IssueComment { created_at: string; user: { login: string } }

interface HealthReport {
  repo: string;
  missingDocs: string[];
  guestPrs: number;
  medianFirstResponseHours: number | null;
  overdue: string[]; // PR URLs waiting longer than the response promise
}

class GitHub {
  constructor(private readonly token: string, private readonly org: string) {}

  private async get<T>(path: string): Promise<T> {
    const res = await fetch(`${API}${path}`, {
      headers: {
        authorization: `Bearer ${this.token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
      },
    });
    if (!res.ok) throw new Error(`GitHub ${res.status} for ${path}`);
    return (await res.json()) as T;
  }

  private async exists(path: string): Promise<boolean> {
    const res = await fetch(`${API}${path}`, {
      method: "HEAD",
      headers: { authorization: `Bearer ${this.token}` },
    });
    return res.ok;
  }

  repos = () => this.get<Repo[]>(`/orgs/${this.org}/repos?per_page=100`);
  teamMembers = (team: string) =>
    this.get<{ login: string }[]>(`/orgs/${this.org}/teams/${team}/members?per_page=100`);
  pulls = (repo: string) =>
    this.get<PullRequest[]>(`/repos/${this.org}/${repo}/pulls?state=all&per_page=50`);
  reviews = (repo: string, n: number) => this.get<Review[]>(`/repos/${this.org}/${repo}/pulls/${n}/reviews`);
  comments = (repo: string, n: number) =>
    this.get<IssueComment[]>(`/repos/${this.org}/${repo}/issues/${n}/comments`);
  hasFile = (repo: string, path: string) => this.exists(`/repos/${this.org}/${repo}/contents/${path}`);
}

const REQUIRED_DOCS = ["README.md", "CONTRIBUTING.md", ".github/CODEOWNERS"];
const HOUR_MS = 3_600_000;

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export async function innerSourceHealth(
  gh: GitHub,
  hostTeams: Record<string, string>, // repo name -> host team slug
  responsePromiseHours: number,
  now = new Date(),
): Promise<HealthReport[]> {
  const repos = (await gh.repos()).filter((r) => !r.archived && r.topics.includes("inner-source"));

  return Promise.all(
    repos.map(async (repo): Promise<HealthReport> => {
      const docChecks = await Promise.all(REQUIRED_DOCS.map((p) => gh.hasFile(repo.name, p)));
      const missingDocs = REQUIRED_DOCS.filter((_, i) => !docChecks[i]);

      const team = hostTeams[repo.name];
      const hosts = new Set(team ? (await gh.teamMembers(team)).map((m) => m.login) : []);
      const guestPrs = (await gh.pulls(repo.name)).filter((pr) => !hosts.has(pr.user.login));

      const waits: number[] = [];
      const overdue: string[] = [];
      for (const pr of guestPrs) {
        const [reviews, comments] = await Promise.all([gh.reviews(repo.name, pr.number), gh.comments(repo.name, pr.number)]);
        const hostResponses = [
          ...reviews.map((r) => ({ at: r.submitted_at, who: r.user.login })),
          ...comments.map((c) => ({ at: c.created_at, who: c.user.login })),
        ]
          .filter((r) => hosts.has(r.who))
          .map((r) => new Date(r.at).getTime());
        const opened = new Date(pr.created_at).getTime();
        const first = hostResponses.length > 0 ? Math.min(...hostResponses) : null;
        const waitedHours = ((first ?? now.getTime()) - opened) / HOUR_MS;
        if (first !== null) waits.push(waitedHours);
        else if (waitedHours > responsePromiseHours) overdue.push(pr.html_url);
      }

      const med = median(waits);
      return {
        repo: repo.name,
        missingDocs,
        guestPrs: guestPrs.length,
        medianFirstResponseHours: med === null ? null : Math.round(med * 10) / 10,
        overdue,
      };
    }),
  );
}
```

inner source program कार्यालय, या मेज़बान टीमें स्वयं, परिणाम वहाँ प्रकाशित करती हैं जहाँ हर कोई उन्हें देख सके:

```typescript
const gh = new GitHub(process.env.GITHUB_TOKEN ?? "", "acme-retail");

const reports = await innerSourceHealth(
  gh,
  { "tax-engine": "finance-platform", "address-validation": "customer-data" },
  48, // host teams promise a first response within two days
);

for (const r of reports) {
  const docs = r.missingDocs.length ? `missing ${r.missingDocs.join(", ")}` : "docs ok";
  console.log(
    `${r.repo}: ${docs}; ${r.guestPrs} guest PRs; median first response ${r.medianFirstResponseHours ?? "n/a"} h; ${r.overdue.length} overdue`,
  );
  r.overdue.forEach((url) => console.log(`  waiting: ${url}`));
}
// tax-engine: docs ok; 7 guest PRs; median first response 9.5 h; 1 overdue
//   waiting: https://github.com/acme-retail/tax-engine/pull/212
// address-validation: missing CONTRIBUTING.md; 2 guest PRs; median first response 61 h; 0 overdue
```

संख्याएँ टीमों को दंडित करने के लिए एक scorecard नहीं हैं। वे मेज़बान के वादे (“हम दो दिनों के भीतर उत्तर देते हैं”) को जाँचने योग्य बनाती हैं, और दिखाती हैं कि एक टीम को कहाँ मदद चाहिए: address-validation टीम एक योगदान मार्गदर्शिका के बिना योगदान पा रही है और धीरे उत्तर दे रही है, जो सुझाता है कि इसे अधिक भरोसेमंद committer समय या कम प्रतिस्पर्धी प्राथमिकताएँ चाहिए।

## कब उपयोग करें

- कई टीमें एक साझा घटक पर निर्भर हैं, और स्वामी टीम उनके अनुरोधों के साथ नहीं चल सकती।
- आप टीमों में एक ही क्षमता के forks, प्रतियाँ, या समानांतर पुनर्कार्यान्वयन देखते हैं।
- engineers छोटे, अच्छी तरह समझे बदलावों के लिए अन्य टीमों की प्रतीक्षा में अवरुद्ध हैं।
- संगठन पहले से एक साझा कोड hosting platform और pull-request-आधारित समीक्षा उपयोग करता है।
- आप टीम सीमाओं के पार ज्ञान फैलाना चाहते हैं और engineers के लिए टीमों के बीच जाना आसान बनाना चाहते हैं।

## कब उपयोग न करें

- कोड सख़्त गोपनीयता या नियामक पृथक्करण के अधीन है (कुछ सुरक्षा, trading, या व्यक्तिगत-data सिस्टम)। कंपनी के अंदर खुलापन स्वयं एक अनुपालन समस्या हो सकता है।
- मेज़बान टीम के पास समीक्षा और मार्गदर्शन के लिए बिल्कुल क्षमता नहीं। भरोसेमंद committer समय के बिना योगदान खोलना अनदेखे pull requests की एक queue उत्पन्न करता है, जो एक स्पष्ट “नहीं” से बदतर है।
- घटक इतनी तेज़ी से बदल रहा है, या इसका डिज़ाइन इतना अस्थिर है, कि बाहरी योगदान ज़्यादातर प्रगति में काम से टकराएँगे।
- संगठन केवल हर टीम के अपने roadmap पर output को पुरस्कृत करता है। cross-team योगदानों के लिए मान्यता के बिना, लोग उन्हें नहीं करेंगे।
- “साझा घटक” वास्तव में एक टीम का आंतरिक विवरण है जिसके कोई अन्य users नहीं। इसे सरल रखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अच्छी तरह समझे बदलावों के लिए स्वामी-टीम अड़चनें हटाता है | अतिथियों की समीक्षा और मार्गदर्शन मेज़बान टीम को वास्तविक समय खर्च करता है |
| forks और दोहराए कार्यान्वयन घटाता है | अतिथि कोड मेज़बान के डिज़ाइन से मेल न खाए और फिर से काम करना पड़े |
| ज्ञान फैलाता है और cross-team संबंध बनाता है | सांस्कृतिक बदलाव, मान्यता, और प्रबंधन समर्थन चाहिए |
| स्वामित्व और जवाबदेही स्पष्ट रहते हैं | खोज योग्यता और दस्तावेज़ीकरण को निरंतर निवेश चाहिए |
| लिखित, सार्वजनिक चर्चाएँ बाद के पाठकों के लिए निर्णय प्रलेखित करती हैं | धीमी मेज़बान प्रतिक्रियाएँ योगदानकर्ताओं को जल्दी हतोत्साहित करती हैं |

केंद्रीय तनाव खुलेपन और संरक्षकता के बीच है। जितनी अधिक स्वतंत्रता से अन्य योगदान दे सकते हैं, एक घटक अपने users के लिए उतनी तेज़ी से विकसित होता है, और इसके स्वामियों के लिए इसे सुसंगत और समर्थन योग्य रखना उतना कठिन है। inner source इसे वैसे हल करता है जैसे स्वस्थ open source projects करते हैं: योगदान खुला है, merge करना नहीं। भरोसेमंद committers, योगदान मार्गदर्शिकाओं, और स्वचालित जाँचों में निवेश करें ताकि हाँ कहना सस्ता हो, और मेज़बान टीम के प्रतिक्रिया वादे को स्पष्ट बनाएँ ताकि अतिथि जानें कि क्या अपेक्षा करनी है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक या दो उच्च माँग वाले घटकों से शुरू करें।** वास्तविक दर्द वाले pilot projects लाभ को दृश्यमान बनाते हैं।
- **पहले आधार दस्तावेज़ीकरण लिखें।** README, CONTRIBUTING, एक आचार संहिता, और कोड स्वामित्व नियम हर बाद के योगदान की लागत घटाते हैं। उन्हें [डॉक्स ऐज़ कोड](../डॉक्स-ऐज़-कोड/) मानें।
- **भरोसेमंद committer समय की रक्षा करें।** भरोसेमंद committers को समीक्षा और मार्गदर्शन के लिए अपने समय का एक मान्य हिस्सा दें, और भूमिका घुमाएँ।
- **पहले issues पर सहमत हों।** अतिथियों से एक बड़े pull request से पहले एक issue खोलने को कहें, ताकि कोड लिखे जाने से पहले डिज़ाइन टकराव सामने आएँ।
- **स्वचालित जाँचें उपयोग करें।** continuous integration द्वारा लागू linting, परीक्षण, और [कोड रिव्यू](../कोड-रिव्यू/) नियम समीक्षकों को डिज़ाइन पर केंद्रित होने देते हैं।
- **इसे दृश्यमान और पुरस्कृत बनाएँ।** प्रदर्शन समीक्षाओं में cross-team योगदान गिनें और उन्हें सार्वजनिक रूप से मनाएँ।
- **लोगों को जोड़ें।** inner source के लिए एक [कम्युनिटी ऑफ़ प्रैक्टिस](../कम्युनिटी-ऑफ़-प्रैक्टिस/) मेज़बान टीमों को जो काम करता है साझा करने में मदद करता है।
- **इसे एक platform के साथ जोड़ें।** व्यापक रूप से उपयोग घटकों का स्वामी एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) एक स्वाभाविक मेज़बान है, और inner source इसे एक ticket queue बनने से रोकता है।

## ज्ञात उपयोग

- टिम ओ'रायली ने 2000 में कंपनियों के अंदर open source प्रथाओं के उपयोग का वर्णन करने के लिए शब्द गढ़ा।
- पेपाल का अपनाना, Andy Oram द्वारा *Getting Started with InnerSource* में वर्णित, सबसे अच्छी तरह प्रलेखित कॉर्पोरेट उदाहरणों में से एक है।
- डनीस कूपर और Klaas-Jan Stol की *Adopting InnerSource* कई बड़ी कंपनियों से केस अध्ययन इकट्ठा करती है।
- इनरसोर्स कॉमन्स foundation एक सार्वजनिक, समुदाय-लिखित पैटर्न library बनाए रखता है, जिसमें Trusted Committer, 30-Day Warranty, और Base Documentation शामिल हैं।

## संबंधित पैटर्न

- [सामूहिक कोड स्वामित्व](../सामूहिक-कोड-स्वामित्व/): एक टीम में हर कोई इसके किसी भी कोड को बदल सकता है; inner source स्वामित्व के जगह पर रहते हुए अन्य टीमों के लिए एक समीक्षित पथ खोलता है।
- [कोड रिव्यू](../कोड-रिव्यू/): वह प्रणाली जिसके ज़रिए अतिथि योगदान स्वीकार होते हैं।
- [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/): साझा घटकों की स्वामी है और अक्सर मेज़बान टीम के रूप में कार्य करती है।
- [कम्युनिटी ऑफ़ प्रैक्टिस](../कम्युनिटी-ऑफ़-प्रैक्टिस/): टीमों में inner source आदतें फैलाता है।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): समझाता है कि टीम-बद्ध स्वामित्व साझा कोड को क्यों आकार देता है, और योगदान खोलना उस आकार को क्यों बदलता है।
- [नॉट इन्वेंटेड हियर](../नॉट-इन्वेंटेड-हियर/): वह रवैया जिसका inner source दूसरी टीमों के कोड को पुन: उपयोग और सुधारना आसान बनाकर प्रतिकार करता है।
- [पहिये का पुनराविष्कार](../पहिये-का-पुनराविष्कार/): वह दोहराव जिसे inner source रोकने का लक्ष्य रखता है।
- [डॉक्स ऐज़ कोड](../डॉक्स-ऐज़-कोड/): योगदान मार्गदर्शिकाओं को कोड के साथ versioned और समीक्षित रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Danese Cooper और Klaas-Jan Stol, *Adopting InnerSource: Principles and Case Studies*, O'Reilly Media, 2018। <https://innersourcecommons.org/learn/books/adopting-innersource-principles-and-case-studies/>
- Andy Oram, *Getting Started with InnerSource*, O'Reilly Media, 2015। <https://innersourcecommons.org/learn/books/getting-started-with-innersource/>
- InnerSource Commons, “InnerSource Patterns”। <https://patterns.innersourcecommons.org/>
- InnerSource Commons, “Trusted Committer” पैटर्न। <https://patterns.innersourcecommons.org/p/trusted-committer>
- InnerSource Commons, “30 Day Warranty” पैटर्न। <https://patterns.innersourcecommons.org/p/30-day-warranty>
- Karl Fogel, *Producing Open Source Software*, O'Reilly Media, 2005। वे open source प्रथाएँ जो inner source उधार लेता है।
- GitHub Docs, “Setting guidelines for repository contributors”। <https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors>
- Wikipedia, “Inner source”। <https://en.wikipedia.org/wiki/Inner_source>
