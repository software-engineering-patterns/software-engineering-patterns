---
title: Arquitectura entre pares
slug: arquitectura-entre-pares
category: architecture
kind: pattern
summary: Construye un sistema a partir de nodos iguales que actúan cada uno como cliente y servidor a la vez, compartiendo recursos directamente entre sí en lugar de a través de un servidor central.
aliases:
  - P2P
  - Red entre pares
  - Red de pares
  - Peer-to-Peer Architecture
  - Peer-to-peer network
tags:
  - architecture-style
  - distributed-systems
  - decentralization
  - networking
related:
  - arquitectura-cliente-servidor
  - diseminación-por-chismes
  - hashing-consistente
  - replicación-sin-líder
  - tipo-de-datos-replicado-libre-de-conflictos
  - latido
  - intermediario
  - vector-de-versiones
---
# Arquitectura entre pares

## Resumen

En una arquitectura [entre pares](https://en.wikipedia.org/wiki/Peer-to-peer) (P2P, por sus siglas en inglés), cada nodo es un par: consume recursos de otros pares y les provee recursos, haciendo de cliente y de servidor a la vez. Los pares se encuentran entre sí, intercambian datos directamente y mantienen el sistema funcionando a medida que se unen y se van. La capacidad crece con la participación, y no hay un servidor central que sobrecargar, pagar o apagar.

## También conocido como

P2P, red entre pares, red de pares. Red superpuesta (overlay) describe la red lógica que forman los pares sobre la red física.

## Intención

Distribuir el almacenamiento, el ancho de banda y el cómputo entre muchos participantes iguales para que el sistema escale con el número de participantes, sobreviva a la pérdida de cualquiera de ellos y no dependa de un solo dueño ni de un punto único de falla.

## Problema

Una cadena minorista tiene 900 tiendas, cada una con una docena de quioscos de autopago y pantallas de precios. Cada lunes por la mañana, la oficina central publica una actualización de 2 GB: el catálogo nuevo, las imágenes de los productos y un parche de software. Cada dispositivo la descarga de un servidor central de actualizaciones a través de la modesta conexión a internet de cada tienda.

El resultado es predecible. A las 6 a.m. unos 10,000 dispositivos golpean juntos el servidor de actualizaciones. El ancho de banda del servidor se satura y las descargas se arrastran. El enlace de cada tienda carga doce copias idénticas del mismo archivo de 2 GB, una por quiosco, así que los pagos con tarjeta de la tienda se ralentizan durante la actualización. La factura de salida de datos de la nube es enorme. Cuando el servidor de actualizaciones tiene una interrupción, ninguna tienda recibe la actualización.

Los quioscos de una tienda están en la misma red local y la mayor parte del día tienen disco y ancho de banda de sobra. Si cada quiosco pudiera obtener partes de la actualización de sus vecinos, la tienda descargaría la actualización una sola vez, y el servidor central atendería una fracción del tráfico.

## Contexto y fuerzas

- **La demanda escala con los participantes.** En cliente-servidor, más clientes significa más carga para el servidor. Quieres que más participantes signifiquen más capacidad.
- **Los recursos están en el borde.** Los propios dispositivos tienen almacenamiento, ancho de banda y CPU ociosos.
- **Los participantes van y vienen.** Los pares se caen, se suspenden, se reinician y pierden conectividad. La rotación (churn) es normal, no excepcional.
- **No se confía del todo en nadie.** Un par puede tener errores, estar desactualizado o ser malicioso, así que los datos deben ser verificables.
- **El descubrimiento es difícil sin un centro.** Un par nuevo debe encontrar a otros sin un servidor bien conocido, o con uno mínimo.
- **Las redes estorban.** Los firewalls y los dispositivos de NAT (traducción de direcciones de red) bloquean las conexiones entrantes, que los pares necesitan.
- **La consistencia es más difícil.** Sin una sola autoridad, los pares pueden no estar de acuerdo sobre el estado actual.

## Solución

Dale a cada nodo el mismo software y las mismas responsabilidades. Cada par:

- **Provee** algún recurso a otros pares: partes de archivos, espacio de almacenamiento, ancho de banda de retransmisión, cómputo.
- **Consume** recursos de otros pares cuando los necesita.
- **Mantiene una vista parcial** de la red: una lista de algunos otros pares, que se actualiza a medida que los pares van y vienen. Ningún par necesita conocer a todos.
- **Localiza recursos** a través de la red superpuesta, ya sea preguntando a sus vecinos o usando un esquema de búsqueda estructurado.
- **Verifica** lo que recibe, normalmente con hashes criptográficos, porque no puede confiar en quien lo envía.

El RFC 5694 caracteriza un sistema P2P como uno donde los elementos que comparten recursos se proveen servicios y se los solicitan entre sí. Dentro de esa definición amplia, los diseños difieren en cómo encuentran las cosas:

- **Las redes superpuestas no estructuradas** conectan a los pares más o menos al azar. Las búsquedas inundan o hacen caminatas aleatorias entre vecinos, como hacía el primer [Gnutella](https://en.wikipedia.org/wiki/Gnutella). Son simples y robustas ante la rotación, pero las búsquedas son caras y no tienen garantía de éxito.
- **Las redes superpuestas estructuradas** acomodan a los pares para que cada clave tenga un hogar determinista, normalmente mediante una [tabla hash distribuida](https://en.wikipedia.org/wiki/Distributed_hash_table) (DHT) como Chord o [Kademlia](https://en.wikipedia.org/wiki/Kademlia). Cualquier clave se encuentra en un número logarítmico de saltos.
- **Los diseños híbridos** conservan un pequeño elemento central para una tarea (indexar, arrancar o coordinar) y hacen el trabajo pesado entre pares. Napster tenía un índice central con transferencias entre pares; BitTorrent usa trackers o una DHT para encontrar pares, y luego intercambia directamente las partes de los archivos.

La diferencia que define frente a la [Arquitectura cliente-servidor](../arquitectura-cliente-servidor/) es la simetría. Un servidor nunca le pide nada a un cliente; un par le pide cosas rutinariamente al mismo par al que atendió un momento antes. También difiere de un [Intermediario](../intermediario/), donde un intermediario enruta cada solicitud: los pares hablan directamente una vez que se encontraron.

## Estructura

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

Cada quiosco primero obtiene el manifiesto de la actualización: una lista de partes y sus hashes. Les pregunta a sus vecinos qué partes tienen, obtiene las partes que le faltan de cualquier vecino que las tenga y verifica cada parte contra el manifiesto. En cuanto un quiosco tiene una parte, se la sirve a los demás. La semilla de origen solo necesita enviar cada parte a la tienda más o menos una vez; después, los quioscos de la tienda se alimentan entre sí. Cada enlace va en ambos sentidos: cada quiosco sube y descarga.

## Ejemplo

Este par en TypeScript comparte una actualización dividida en partes de tamaño fijo. El transporte de red se abstrae detrás de una interfaz para que el ejemplo corra en memoria; en producción iría sobre TCP, QUIC o canales de datos de WebRTC. El manifiesto, que lista los hashes de las partes, viene de la oficina central y es el ancla de confianza: los pares no son confiables, las partes se verifican.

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

Uso: un transporte en memoria conecta cuatro quioscos de una tienda. La oficina central siembra dos partes en cada uno de dos quioscos; los quioscos completan el resto entre ellos.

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

El origen envió cada parte una vez; el enlace de la tienda cargó una copia de la actualización en lugar de doce. Tres detalles hacen de esto un diseño P2P real y no un juguete. Cada par ejecuta el mismo código y juega ambos roles. Los pares verifican cada parte contra el manifiesto, así que un quiosco corrupto u hostil no puede envenenar a los demás. Y los vecinos inalcanzables salen en silencio de la vista, así que la rotación degrada el sistema poco a poco en lugar de romperlo. Un sistema en producción agregaría la [Diseminación por chismes](../diseminación-por-chismes/) para la membresía, para que los quioscos se enteren unos de otros sin la malla completa codificada aquí.

## Cuándo usarlo

- La demanda del mismo contenido es repentina y extendida, y quieres que la capacidad crezca con el número de consumidores: actualizaciones de software, distribución de medios, compartir conjuntos de datos grandes.
- Los participantes tienen recursos de sobra en el borde y pueden alcanzarse entre sí.
- Ninguna parte debería ser dueña del sistema, controlarlo ni poder apagarlo, por ejemplo en los libros contables descentralizados o la publicación resistente a la censura.
- La baja latencia entre participantes cercanos importa más que un viaje de ida y vuelta a un servidor central: llamadas de voz y vídeo, sesiones multijugador, colaboración local.
- El sistema debe seguir funcionando cuando cualquier nodo individual, incluida la fuente original, está desconectado.

## Cuándo no usarlo

- Necesitas una sola respuesta con autoridad, consistencia estricta o transacciones sobre datos compartidos. Un servidor central con replicación, como en la [Arquitectura cliente-servidor](../arquitectura-cliente-servidor/), es mucho más simple.
- Los participantes son pocos, estables y bien equipados. Un servidor maneja esa carga sin esfuerzo.
- Debes controlar exactamente quién ve qué datos y auditar cada acceso. Los datos se extienden a pares que tú no elegiste.
- Los dispositivos funcionan con batería o con conexiones medidas, y las personas usuarias objetarían que sus recursos se usen para otros.
- Tu equipo no puede permitirse depurar un sistema cuyo estado está repartido en miles de máquinas que no opera.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La capacidad crece con el número de participantes | El descubrimiento, el enrutamiento y el cruce de NAT agregan una complejidad considerable |
| Ningún punto único de falla o de control | Ninguna autoridad única, así que la consistencia es débil o cara |
| Usa los recursos ociosos del borde y baja los costos centrales | La seguridad es más difícil: los pares pueden mentir, aprovecharse o inundar (ataques Sybil) |
| Sobrevive a la rotación y a la pérdida de la fuente original | El rendimiento es desigual y difícil de predecir |
| Caminos cortos entre pares cercanos | Es difícil de monitorear, depurar, actualizar y gobernar |
| Resistente al apagado y a la censura | Exposición legal y de privacidad para los participantes que retransmiten datos |

La tensión central está entre la descentralización y el control. Quitar el servidor quita el cuello de botella, el punto único de falla y el centro de costos, y también quita el único lugar donde podrías imponer reglas, verlo todo y arreglar las cosas. Muchos sistemas exitosos se quedan en un híbrido: un elemento central delgado para la confianza (manifiestos firmados, identidad, arranque) y pares para el trabajo pesado. Pregúntate qué tarea necesita de verdad un centro y conserva solo esa.

## Notas de implementación

- **Ancla la confianza fuera de los pares.** Firma los manifiestos o usa identificadores direccionados por contenido (el hash es el nombre) para que cualquier par pueda verificar los datos de cualquier otro.
- **Planea para el NAT y los firewalls.** Usa una técnica estándar de [cruce de NAT](https://en.wikipedia.org/wiki/NAT_traversal) como ICE (Interactive Connectivity Establishment, RFC 8445), y ofrece retransmisores para los pares que no pueden conectarse directamente.
- **Arranca de alguna manera.** Un par nuevo necesita al menos una dirección para empezar: una lista de nodos semilla, un tracker, el descubrimiento en la red local o un nombre DNS.
- **Detecta las salidas.** Usa un [Latido](../latido/) o la expulsión tras solicitudes fallidas para que los pares muertos salgan de la vista.
- **Coloca los datos de forma determinista cuando necesites búsquedas.** El [Hashing consistente](../hashing-consistente/), la base de las DHT, asigna cada clave a pares cercanos y limita el reacomodo cuando los pares se unen o se van.
- **Espera conflictos cuando los pares escriben.** Para los datos compartidos mutables, usa la [Replicación sin líder](../replicación-sin-líder/) con un [Vector de versiones](../vector-de-versiones/) para detectar actualizaciones concurrentes, o un [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/) para fusionarlas automáticamente.
- **Desalienta a los aprovechados.** El estrangulamiento de ojo por ojo de BitTorrent recompensa a los pares que suben; sin algún incentivo, muchos pares solo consumen.
- **Prueba con rotación.** Simula pares que se unen, se van y mienten en grandes cantidades; la corrección en una red estable demuestra poco.

## Usos conocidos

- BitTorrent distribuye archivos intercambiando partes entre pares, con trackers o una DHT basada en Kademlia para el descubrimiento.
- IPFS (InterPlanetary File System) guarda y recupera datos direccionados por contenido entre pares usando una DHT.
- Bitcoin y muchas otras blockchains propagan transacciones y bloques sobre una red entre pares sin servidor central.
- WebRTC permite que los navegadores intercambien audio, vídeo y datos directamente, usando servidores solo para la señalización y la retransmisión cuando hace falta.
- Windows Delivery Optimization puede obtener actualizaciones de Windows de otras PC en la red local o en internet.
- Dynamo de Amazon y Apache Cassandra usan nodos de almacenamiento simétricos, parecidos a pares, con membresía basada en chismes.

## Patrones relacionados

- [Arquitectura cliente-servidor](../arquitectura-cliente-servidor/): la alternativa asimétrica con una autoridad central; la mayoría de los sistemas P2P toman un poco de ella para el arranque o la confianza.
- [Diseminación por chismes](../diseminación-por-chismes/): cómo los pares difunden la membresía y el estado sin un registro central.
- [Hashing consistente](../hashing-consistente/): el esquema de colocación detrás de las tablas hash distribuidas.
- [Replicación sin líder](../replicación-sin-líder/): replicación al estilo de los pares, donde cualquier nodo acepta escrituras.
- [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/): tipos de datos que los pares pueden actualizar de forma independiente y fusionar sin coordinación.
- [Vector de versiones](../vector-de-versiones/): da seguimiento a la causalidad entre las actualizaciones hechas en distintos pares.
- [Latido](../latido/): detecta a los pares que se fueron o fallaron.
- [Intermediario](../intermediario/): enruta cada solicitud a través de un intermediario, mientras que los pares hablan directamente una vez que se encontraron.

## Referencias y lecturas adicionales

- G. Camarillo (editor) y el IAB, «Peer-to-Peer (P2P) Architecture: Definition, Taxonomies, Examples, and Applicability», RFC 5694, IETF, 2009. <https://www.rfc-editor.org/rfc/rfc5694>
- Petar Maymounkov y David Mazières, «Kademlia: A Peer-to-peer Information System Based on the XOR Metric», International Workshop on Peer-to-Peer Systems (IPTPS), 2002. <https://pdos.csail.mit.edu/~petar/papers/maymounkov-kademlia-lncs.pdf>
- Ion Stoica, Robert Morris, David Karger, M. Frans Kaashoek y Hari Balakrishnan, «Chord: A Scalable Peer-to-peer Lookup Service for Internet Applications», ACM SIGCOMM, 2001. <https://doi.org/10.1145/383059.383071>
- Bram Cohen, «The BitTorrent Protocol Specification», BEP 3. <https://www.bittorrent.org/beps/bep_0003.html>
- Satoshi Nakamoto, «Bitcoin: A Peer-to-Peer Electronic Cash System», 2008. <https://bitcoin.org/bitcoin.pdf>
- A. Keranen, C. Holmberg y J. Rosenberg, «Interactive Connectivity Establishment (ICE): A Protocol for Network Address Translator (NAT) Traversal», RFC 8445, IETF, 2018. <https://www.rfc-editor.org/rfc/rfc8445>
- Andrew S. Tanenbaum y Maarten van Steen, *Distributed Systems: Principles and Paradigms*, 2.ª edición, Pearson Prentice Hall, 2007. El capítulo 2 trata las arquitecturas entre pares estructuradas, no estructuradas e híbridas.
- Wikipedia, «Peer-to-peer». <https://en.wikipedia.org/wiki/Peer-to-peer>
