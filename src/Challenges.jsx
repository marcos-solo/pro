import { useEffect, useState } from 'react';
import { simulatePacket } from './networkEngine.js';
import { loadProfile, saveProfile } from './progressStore.js';
import { triggerConfetti } from './confetti.js';
import { playUiClick } from './soundEngine.js';
import { toast } from './toastStore.js';

const CHALLENGES = [
  {
    id: 'ch-1',
    level: '01',
    difficulty: 'Easy',
    title: 'The Broken Switch Uplink',
    category: 'Layer 1 & 2 Cabling',
    brief: 'Two departments each have their own switch. PC1 needs to send a packet to PC2, but the uplink connection between Switch A and Switch B is broken or uses the wrong cable type.',
    hint: 'Switches are like-devices. In standard Ethernet guidelines, connecting a switch to another switch requires a crossover cable (or OM4 fiber).',
    initialNodes: [
      { id: 1, name: 'Workstation 1', type: 'PC', x: 20, y: 50, ip: '192.168.1.10', prefixLength: 24, gateway: '192.168.1.1', mac: 'AA:BB:CC:00:00:11' },
      { id: 2, name: 'Switch A', type: 'Switch', x: 40, y: 50, mac: '02:00:00:00:00:22' },
      { id: 3, name: 'Switch B', type: 'Switch', x: 60, y: 50, mac: '02:00:00:00:00:33' },
      { id: 4, name: 'Workstation 2', type: 'PC', x: 80, y: 50, ip: '192.168.1.20', prefixLength: 24, gateway: '192.168.1.1', mac: 'AA:BB:CC:00:00:44' },
    ],
    initialLinks: [
      { from: 1, to: 2, cable: 'straightThrough' },
      { from: 3, to: 4, cable: 'straightThrough' },
    ],
    sourceId: 1,
    destId: 4,
    verify: (nodes, links) => {
      const res = simulatePacket({ nodes, links, sourceId: 1, destinationId: 4 });
      if (res.error) return { ok: false, msg: res.error };
      const hasUplink = links.some((l) => (
        ((l.from === 2 && l.to === 3) || (l.from === 3 && l.to === 2)) &&
        (l.cable === 'crossover' || l.cable === 'fiber')
      ));
      if (!hasUplink) return { ok: false, msg: 'Connect Switch A and Switch B using a Crossover (Cat6) or Fiber cable.' };
      return { ok: true, msg: 'Workstation 1 successfully reached Workstation 2 across the switch uplink!' };
    },
  },
  {
    id: 'ch-2',
    level: '02',
    difficulty: 'Easy',
    title: 'The Subnet Mismatch',
    category: 'IP Addressing & Subnets',
    brief: 'Laptop 1 and Laptop 2 are plugged into the same local switch, but they cannot communicate. Laptop 1 is on 192.168.1.10/24, but Laptop 2 was accidentally configured with IP 192.168.2.20/24.',
    hint: 'Without a Layer 3 router, devices on the same switch must share the same network address prefix (192.168.1.x/24).',
    initialNodes: [
      { id: 1, name: 'Laptop 1', type: 'PC', x: 25, y: 50, ip: '192.168.1.10', prefixLength: 24, gateway: '', mac: 'AA:BB:CC:00:00:11' },
      { id: 2, name: 'Office Switch', type: 'Switch', x: 50, y: 50, mac: '02:00:00:00:00:22' },
      { id: 3, name: 'Laptop 2', type: 'PC', x: 75, y: 50, ip: '192.168.2.20', prefixLength: 24, gateway: '', mac: 'AA:BB:CC:00:00:33' },
    ],
    initialLinks: [
      { from: 1, to: 2, cable: 'straightThrough' },
      { from: 2, to: 3, cable: 'straightThrough' },
    ],
    sourceId: 1,
    destId: 3,
    verify: (nodes, links) => {
      const node2 = nodes.find((n) => n.id === 3);
      if (!node2.ip.startsWith('192.168.1.')) {
        return { ok: false, msg: `Laptop 2 is still on ${node2.ip}. It needs an IP in 192.168.1.x/24.` };
      }
      const res = simulatePacket({ nodes, links, sourceId: 1, destinationId: 3 });
      if (res.error) return { ok: false, msg: res.error };
      return { ok: true, msg: 'Subnet matched! Both laptops communicate directly over Layer 2.' };
    },
  },
  {
    id: 'ch-3',
    level: '03',
    difficulty: 'Medium',
    title: 'The Missing Default Gateway',
    category: 'Routing',
    brief: 'Your PC needs to access a cloud Web Server at 93.184.216.34. The router interface connected to your switch is 192.168.1.1, but your PC has no default gateway configured.',
    hint: 'When a destination IP is outside the local subnet, the PC must know the router IP to forward packets to. Set the PC default gateway to 192.168.1.1.',
    initialNodes: [
      { id: 1, name: 'My PC', type: 'PC', x: 20, y: 50, ip: '192.168.1.5', prefixLength: 24, gateway: '', mac: 'AA:BB:CC:00:00:11' },
      { id: 2, name: 'LAN Switch', type: 'Switch', x: 42, y: 50, mac: '02:00:00:00:00:22' },
      {
        id: 3, name: 'Gateway Router', type: 'Router', x: 64, y: 50,
        interfaces: [
          { name: 'Gi0/0', ip: '192.168.1.1', prefixLength: 24, mac: '02:00:00:00:00:31' },
          { name: 'Gi0/1', ip: '93.184.216.1', prefixLength: 24, mac: '02:00:00:00:00:32' },
        ],
      },
      { id: 4, name: 'Web Server', type: 'Server', x: 86, y: 50, ip: '93.184.216.34', prefixLength: 24, gateway: '93.184.216.1', mac: 'AA:BB:CC:00:00:44' },
    ],
    initialLinks: [
      { from: 1, to: 2, cable: 'straightThrough' },
      { from: 2, to: 3, cable: 'straightThrough' },
      { from: 3, to: 4, cable: 'straightThrough' },
    ],
    sourceId: 1,
    destId: 4,
    verify: (nodes, links) => {
      const pc = nodes.find((n) => n.id === 1);
      if (pc.gateway !== '192.168.1.1') {
        return { ok: false, msg: `My PC gateway is set to "${pc.gateway || 'none'}". It must be 192.168.1.1.` };
      }
      const res = simulatePacket({ nodes, links, sourceId: 1, destinationId: 4 });
      if (res.error) return { ok: false, msg: res.error };
      return { ok: true, msg: 'Packet routed! The PC forwards off-subnet traffic to the gateway router.' };
    },
  },
  {
    id: 'ch-4',
    level: '04',
    difficulty: 'Medium',
    title: 'The Firewall Barrier',
    category: 'Security & Access Control',
    brief: 'A branch office PC is attempting to reach the internal file server at 10.0.0.50, but the perimeter Firewall has a security rule actively blocking traffic to that server.',
    hint: 'Select the Firewall device and review or clear the deny rule blocking 10.0.0.50.',
    initialNodes: [
      { id: 1, name: 'Branch PC', type: 'PC', x: 20, y: 50, ip: '192.168.1.10', prefixLength: 24, gateway: '192.168.1.1', mac: 'AA:BB:CC:00:00:11' },
      { id: 2, name: 'Switch', type: 'Switch', x: 40, y: 50, mac: '02:00:00:00:00:22' },
      {
        id: 3, name: 'Corporate Firewall', type: 'Firewall', x: 60, y: 50,
        interfaces: [
          { name: 'inside', ip: '192.168.1.1', prefixLength: 24, mac: '02:00:00:00:00:31' },
          { name: 'dmz', ip: '10.0.0.1', prefixLength: 24, mac: '02:00:00:00:00:32' },
        ],
        rules: [{ id: 'rule1', name: 'Block Server', action: 'deny', targetIp: '10.0.0.50' }],
      },
      { id: 4, name: 'File Server', type: 'Server', x: 80, y: 50, ip: '10.0.0.50', prefixLength: 24, gateway: '10.0.0.1', mac: 'AA:BB:CC:00:00:44' },
    ],
    initialLinks: [
      { from: 1, to: 2, cable: 'straightThrough' },
      { from: 2, to: 3, cable: 'straightThrough' },
      { from: 3, to: 4, cable: 'straightThrough' },
    ],
    sourceId: 1,
    destId: 4,
    verify: (nodes, links) => {
      const fw = nodes.find((n) => n.id === 3);
      const isBlocked = fw?.rules?.some((r) => r.action === 'deny' && (!r.targetIp || r.targetIp === '10.0.0.50'));
      if (isBlocked) {
        return { ok: false, msg: 'The Firewall still has an active deny rule blocking 10.0.0.50.' };
      }
      const res = simulatePacket({ nodes, links, sourceId: 1, destinationId: 4 });
      if (res.error) return { ok: false, msg: res.error };
      return { ok: true, msg: 'Firewall policy updated! The Branch PC can now securely access the File Server.' };
    },
  },
  {
    id: 'ch-5',
    level: '05',
    difficulty: 'Hard',
    title: 'The Infinite Routing Loop',
    category: 'Advanced Routing & TTL',
    brief: 'A network loop between Router A and Router B causes packets destined for 172.16.0.10 to bounce endlessly back and forth until the TTL drops to 0 and the packet dies.',
    hint: 'Inspect Router B. Its route for 172.16.0.0/24 points back to Router A instead of forward to the target network.',
    initialNodes: [
      { id: 1, name: 'Workstation', type: 'PC', x: 15, y: 50, ip: '192.168.1.10', prefixLength: 24, gateway: '192.168.1.1', mac: 'AA:BB:CC:00:00:11' },
      {
        id: 2, name: 'Router A', type: 'Router', x: 38, y: 50,
        interfaces: [
          { name: 'Gi0/0', ip: '192.168.1.1', prefixLength: 24, mac: '02:00:00:00:00:21' },
          { name: 'Gi0/1', ip: '10.0.0.1', prefixLength: 24, mac: '02:00:00:00:00:22' },
        ],
        routes: [{ network: '172.16.0.0', prefixLength: 24, nextHop: '10.0.0.2' }],
      },
      {
        id: 3, name: 'Router B', type: 'Router', x: 62, y: 50,
        interfaces: [
          { name: 'Gi0/0', ip: '10.0.0.2', prefixLength: 24, mac: '02:00:00:00:00:31' },
          { name: 'Gi0/1', ip: '172.16.0.1', prefixLength: 24, mac: '02:00:00:00:00:32' },
        ],
        routes: [{ network: '172.16.0.0', prefixLength: 24, nextHop: '10.0.0.1' }],
      },
      { id: 4, name: 'Target Server', type: 'Server', x: 85, y: 50, ip: '172.16.0.10', prefixLength: 24, gateway: '172.16.0.1', mac: 'AA:BB:CC:00:00:44' },
    ],
    initialLinks: [
      { from: 1, to: 2, cable: 'straightThrough' },
      { from: 2, to: 3, cable: 'serial' },
      { from: 3, to: 4, cable: 'straightThrough' },
    ],
    sourceId: 1,
    destId: 4,
    verify: (nodes, links) => {
      const routerB = nodes.find((n) => n.id === 3);
      const badRoute = routerB?.routes?.some((r) => r.network === '172.16.0.0' && r.nextHop === '10.0.0.1');
      if (badRoute) {
        return { ok: false, msg: 'Router B is still pointing 172.16.0.0/24 traffic back to 10.0.0.1 (Router A)!' };
      }
      const res = simulatePacket({ nodes, links, sourceId: 1, destinationId: 4 });
      if (res.error) return { ok: false, msg: res.error };
      return { ok: true, msg: 'Routing loop broken! The packet reaches Target Server with healthy TTL.' };
    },
  },
  {
    id: 'ch-6',
    level: '06',
    difficulty: 'Medium',
    title: 'The Blocked Port (Security ACL)',
    category: 'Firewall & Port Filtering',
    brief: 'A desktop needs to reach the Web Server on port 80, but an overzealous security rule on Edge Firewall drops all incoming web traffic.',
    hint: 'Edit or remove the blocking rule on Edge Firewall to permit port 80 (HTTP) traffic.',
    initialNodes: [
      { id: 1, name: 'Client PC', type: 'PC', x: 20, y: 50, ip: '192.168.1.15', prefixLength: 24, gateway: '192.168.1.1', mac: 'AA:BB:CC:00:00:15' },
      {
        id: 2, name: 'Edge Firewall', type: 'Firewall', x: 50, y: 50,
        interfaces: [
          { name: 'inside', ip: '192.168.1.1', prefixLength: 24, mac: '02:00:00:00:00:21' },
          { name: 'outside', ip: '93.184.216.1', prefixLength: 24, mac: '02:00:00:00:00:22' },
        ],
        rules: [{ id: 'r-http', name: 'Drop Web Port 80', action: 'deny', targetIp: '93.184.216.34', port: 80 }],
      },
      { id: 3, name: 'Web Host', type: 'Server', x: 80, y: 50, ip: '93.184.216.34', prefixLength: 24, gateway: '93.184.216.1', mac: 'AA:BB:CC:00:00:34' },
    ],
    initialLinks: [
      { from: 1, to: 2, cable: 'straightThrough' },
      { from: 2, to: 3, cable: 'straightThrough' },
    ],
    sourceId: 1,
    destId: 3,
    verify: (nodes, links) => {
      const fw = nodes.find((n) => n.id === 2);
      const blocked = fw?.rules?.some((r) => r.action === 'deny');
      if (blocked) {
        return { ok: false, msg: 'Edge Firewall still contains a deny rule dropping traffic.' };
      }
      const res = simulatePacket({ nodes, links, sourceId: 1, destinationId: 3, protocol: 'TCP', port: 80 });
      if (res.error) return { ok: false, msg: res.error };
      return { ok: true, msg: 'Port 80 HTTP permitted! The client successfully connects to the Web Host.' };
    },
  },
  {
    id: 'ch-7',
    level: '07',
    difficulty: 'Medium',
    title: 'The Misconfigured DNS Server',
    category: 'Application & DNS',
    brief: 'A user attempts to resolve domain names, but their PC is configured with a dead DNS IP (192.168.1.250). Update the client to point to the real Gateway/DNS at 192.168.1.1.',
    hint: 'Configure the default gateway and DNS settings on Laptop 1 to point to 192.168.1.1.',
    initialNodes: [
      { id: 1, name: 'User Laptop', type: 'PC', x: 20, y: 50, ip: '192.168.1.100', prefixLength: 24, gateway: '192.168.1.1', dns: '192.168.1.250', mac: 'AA:BB:CC:00:00:10' },
      { id: 2, name: 'Switch', type: 'Switch', x: 50, y: 50, mac: '02:00:00:00:00:20' },
      {
        id: 3, name: 'Router & DNS', type: 'Router', x: 80, y: 50, isDns: true,
        interfaces: [{ name: 'eth0', ip: '192.168.1.1', prefixLength: 24, mac: '02:00:00:00:00:30' }],
      },
    ],
    initialLinks: [
      { from: 1, to: 2, cable: 'straightThrough' },
      { from: 2, to: 3, cable: 'straightThrough' },
    ],
    sourceId: 1,
    destId: 3,
    verify: (nodes, links) => {
      const laptop = nodes.find((n) => n.id === 1);
      if (laptop.dns !== '192.168.1.1' && laptop.dns !== '8.8.8.8') {
        return { ok: false, msg: `Laptop DNS is currently set to "${laptop.dns || 'none'}". It should point to 192.168.1.1.` };
      }
      const res = simulatePacket({ nodes, links, sourceId: 1, destinationId: 3 });
      if (res.error) return { ok: false, msg: res.error };
      return { ok: true, msg: 'DNS configured! The laptop can now resolve domain names across the network.' };
    },
  },
  {
    id: 'ch-8',
    level: '08',
    difficulty: 'Easy',
    title: 'The Unassigned Client (DHCP)',
    category: 'DHCP & Addressing',
    brief: 'A freshly connected tablet is offline with an unassigned IP (0.0.0.0). Provide it with an IP on the 192.168.1.0/24 subnet (e.g. 192.168.1.75) and set its gateway to 192.168.1.1.',
    hint: 'Open the inspector for the Tablet and set its IP to 192.168.1.75 and Gateway to 192.168.1.1.',
    initialNodes: [
      { id: 1, name: 'Offline Tablet', type: 'PC', x: 20, y: 50, ip: '0.0.0.0', prefixLength: 24, gateway: '', mac: 'AA:BB:CC:00:00:77' },
      { id: 2, name: 'Access Point', type: 'Switch', x: 50, y: 50, mac: '02:00:00:00:00:72' },
      {
        id: 3, name: 'Home Gateway', type: 'Router', x: 80, y: 50,
        interfaces: [{ name: 'LAN', ip: '192.168.1.1', prefixLength: 24, mac: '02:00:00:00:00:71' }],
      },
    ],
    initialLinks: [
      { from: 1, to: 2, cable: 'straightThrough' },
      { from: 2, to: 3, cable: 'straightThrough' },
    ],
    sourceId: 1,
    destId: 3,
    verify: (nodes, links) => {
      const tablet = nodes.find((n) => n.id === 1);
      if (tablet.ip === '0.0.0.0' || !tablet.ip.startsWith('192.168.1.')) {
        return { ok: false, msg: 'Tablet still has no valid 192.168.1.x IP address assigned.' };
      }
      if (tablet.gateway !== '192.168.1.1') {
        return { ok: false, msg: 'Tablet default gateway must be set to 192.168.1.1.' };
      }
      const res = simulatePacket({ nodes, links, sourceId: 1, destinationId: 3 });
      if (res.error) return { ok: false, msg: res.error };
      return { ok: true, msg: 'Tablet online and leased! It successfully reaches the Home Gateway.' };
    },
  },
];

const STORAGE_CHALLENGES = 'netwise.challenges.solved';

function loadSolved() {
  try {
    const raw = window.localStorage.getItem(STORAGE_CHALLENGES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getCertificateMeta(solvedList) {
  const count = solvedList.length;
  const total = CHALLENGES.length;
  const rank = count === total ? 'Master Network Specialist' : count >= 4 ? 'Senior Network Practitioner' : 'Network Practitioner';
  const now = new Date();
  const issuedDate = now.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const credentialId = `NW-${now.getFullYear()}-${String(count).padStart(2, '0')}0${total}`;
  return { count, total, rank, issuedDate, credentialId };
}

function buildCertificateSvg({ recipientName, solvedCount, totalCount, rank, issuedDate, credentialId }) {
  const safeRecipient = escapeXml(recipientName || 'Network Engineer');
  const safeRank = escapeXml(rank);
  const safeDate = escapeXml(issuedDate);
  const safeCred = escapeXml(credentialId);

  const cornerFlourish = (transform) => `
    <g transform="${transform}" stroke="url(#goldGrad)" fill="none" stroke-linecap="round">
      <path d="M 0 0 L 42 0 M 0 0 L 0 42" stroke-width="2.5"/>
      <path d="M 8 8 L 32 8 M 8 8 L 8 32" stroke-width="1.2"/>
      <path d="M 0 18 Q 18 18 18 0" stroke-width="1.4"/>
      <circle cx="8" cy="8" r="2.5" fill="url(#goldGrad)"/>
      <circle cx="24" cy="24" r="1.8" fill="url(#goldGrad)"/>
    </g>
  `;

  // Build scalloped 20-point gold seal polygon
  const sealPoints = Array.from({ length: 40 }, (_, i) => {
    const angle = (i * Math.PI) / 20;
    const radius = i % 2 === 0 ? 46 : 40;
    return `${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`;
  }).join(' ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 850" width="1100" height="850">
    <defs>
      <radialGradient id="paperGlow" cx="50%" cy="46%" r="65%">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="65%" stop-color="#fcf9f1"/>
        <stop offset="100%" stop-color="#f3ecdc"/>
      </radialGradient>
      <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#9e731e"/>
        <stop offset="35%" stop-color="#e3c064"/>
        <stop offset="65%" stop-color="#c3962e"/>
        <stop offset="100%" stop-color="#875f13"/>
      </linearGradient>
      <linearGradient id="sealRibbon" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#143a2b"/>
        <stop offset="100%" stop-color="#0b2219"/>
      </linearGradient>
    </defs>

    <!-- Ivory Parchment Background -->
    <rect width="1100" height="850" fill="url(#paperGlow)"/>

    <!-- Subtle Guilloche / Network Mesh Watermark -->
    <g transform="translate(550, 425)" opacity="0.045" stroke="#1e293b" fill="none">
      <circle r="210" stroke-width="1.5"/>
      <circle r="175" stroke-width="1" stroke-dasharray="6 6"/>
      <circle r="130" stroke-width="1.2"/>
      <polygon points="0,-175 151,-87 151,87 0,175 -151,87 -151,-87" stroke-width="1.2"/>
      <polygon points="0,-175 151,87 -151,87" stroke-width="1"/>
      <polygon points="0,175 151,-87 -151,-87" stroke-width="1"/>
      <line x1="-210" y1="0" x2="210" y2="0" stroke-width="0.9"/>
      <line x1="0" y1="-210" x2="0" y2="210" stroke-width="0.9"/>
    </g>

    <!-- Outer Navy Frame & Gold Foil Borders -->
    <rect x="26" y="26" width="1048" height="798" fill="none" stroke="#15242e" stroke-width="10"/>
    <rect x="36" y="36" width="1028" height="778" fill="none" stroke="url(#goldGrad)" stroke-width="3"/>
    <rect x="48" y="48" width="1004" height="754" fill="none" stroke="#c89f3c" stroke-opacity="0.45" stroke-width="1.2"/>

    <!-- Ornate Gold Filigree Corners -->
    ${cornerFlourish('translate(58, 58)')}
    ${cornerFlourish('translate(1042, 58) scale(-1, 1)')}
    ${cornerFlourish('translate(58, 792) scale(1, -1)')}
    ${cornerFlourish('translate(1042, 792) scale(-1, -1)')}

    <!-- Top Academy Crest -->
    <g transform="translate(550, 108)">
      <circle cx="0" cy="0" r="22" fill="#15242e" stroke="url(#goldGrad)" stroke-width="2"/>
      <circle cx="-7" cy="4" r="3" fill="#e3c064"/>
      <circle cx="7" cy="4" r="3" fill="#e3c064"/>
      <circle cx="0" cy="-7" r="3.2" fill="#e3c064"/>
      <line x1="0" y1="-7" x2="-7" y2="4" stroke="#e3c064" stroke-width="1.5"/>
      <line x1="0" y1="-7" x2="7" y2="4" stroke="#e3c064" stroke-width="1.5"/>
      <line x1="-7" y1="4" x2="7" y2="4" stroke="#e3c064" stroke-width="1.5"/>
    </g>

    <text x="550" y="158" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="13" font-weight="700" letter-spacing="6" fill="#9c7018">
      NETWISE ACADEMY · NETWORK ENGINEERING
    </text>

    <!-- Main Diploma Title -->
    <text x="550" y="222" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="44" font-weight="700" letter-spacing="1.5" fill="#111d27">
      CERTIFICATE OF ACHIEVEMENT
    </text>

    <!-- Decorative Gold Rule with Diamond -->
    <g transform="translate(550, 246)">
      <line x1="-220" y1="0" x2="-16" y2="0" stroke="url(#goldGrad)" stroke-width="1.5"/>
      <polygon points="0,-6 6,0 0,6 -6,0" fill="url(#goldGrad)"/>
      <line x1="16" y1="0" x2="220" y2="0" stroke="url(#goldGrad)" stroke-width="1.5"/>
    </g>

    <text x="550" y="294" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="13" font-weight="600" letter-spacing="4" fill="#64748b">
      THIS CREDENTIAL IS PROUDLY PRESENTED TO
    </text>

    <!-- Recipient Name -->
    <text x="550" y="366" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="46" font-style="italic" font-weight="700" fill="#0f172a">
      ${safeRecipient}
    </text>
    <line x1="250" y1="386" x2="850" y2="386" stroke="url(#goldGrad)" stroke-width="2"/>

    <!-- Citation Copy -->
    <text x="550" y="438" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="17" fill="#334155">
      For demonstrated mastery and hands-on problem-solving in computer network architecture,
    </text>
    <text x="550" y="466" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="17" fill="#334155">
      dynamic packet routing, CIDR subnet design, and live troubleshooting verification.
    </text>

    <!-- Achievement Metric Pills -->
    <g transform="translate(550, 532)">
      <rect x="-295" y="-22" width="265" height="44" rx="22" fill="#f5efe0" stroke="#d4af37" stroke-width="1.2"/>
      <text x="-162.5" y="5" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="600" fill="#1e293b">
        LABS VERIFIED:  ${solvedCount} / ${totalCount}
      </text>

      <rect x="30" y="-22" width="285" height="44" rx="22" fill="#f5efe0" stroke="#d4af37" stroke-width="1.2"/>
      <text x="172.5" y="5" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="600" fill="#1e293b">
        RANK:  ${safeRank.toUpperCase()}
      </text>
    </g>

    <!-- Bottom 3-Column Footer -->
    <!-- Left: Issue Date & Credential ID -->
    <g transform="translate(115, 675)">
      <text x="0" y="0" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" letter-spacing="2" fill="#64748b">DATE ISSUED</text>
      <text x="0" y="22" font-family="Georgia, serif" font-size="15" font-weight="600" fill="#111d27">${safeDate}</text>
      <text x="0" y="52" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" letter-spacing="2" fill="#64748b">CREDENTIAL ID</text>
      <text x="0" y="72" font-family="monospace" font-size="13" font-weight="600" fill="#9c7018">${safeCred}</text>
    </g>

    <!-- Center: Gold Foil Seal & Ribbons -->
    <g transform="translate(550, 682)">
      <polygon points="-24,25 -34,82 -14,70 -2,86 6,25" fill="url(#sealRibbon)"/>
      <polygon points="-6,25 2,86 14,70 34,82 24,25" fill="url(#sealRibbon)"/>
      <polygon points="${sealPoints}" fill="url(#goldGrad)" stroke="#875f13" stroke-width="1.2"/>
      <circle cx="0" cy="0" r="34" fill="#fcf9f1" stroke="#875f13" stroke-width="1.2"/>
      <circle cx="0" cy="0" r="29" fill="url(#goldGrad)" stroke="#fcf9f1" stroke-width="1"/>
      <text x="0" y="-6" text-anchor="middle" font-family="system-ui, sans-serif" font-size="8.5" font-weight="800" letter-spacing="1.2" fill="#ffffff">NETWISE</text>
      <text x="0" y="7" text-anchor="middle" font-family="Georgia, serif" font-size="13" fill="#ffffff">★</text>
      <text x="0" y="19" text-anchor="middle" font-family="system-ui, sans-serif" font-size="7.5" font-weight="700" letter-spacing="1" fill="#ffffff">VERIFIED</text>
    </g>

    <!-- Right: Calligraphic Signature -->
    <g transform="translate(865, 690)">
      <path d="M -95 4 C -75 -26, -55 -22, -45 0 C -35 16, -20 -18, -5 -6 C 12 8, 25 -22, 42 -4 C 55 8, 72 -8, 92 -2" fill="none" stroke="#15242e" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="-115" y1="22" x2="115" y2="22" stroke="#64748b" stroke-width="1.2"/>
      <text x="0" y="42" text-anchor="middle" font-family="Georgia, serif" font-size="13.5" font-weight="700" fill="#111d27">Netwise Evaluation Engine</text>
      <text x="0" y="60" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10.5" letter-spacing="1.5" fill="#64748b">DIRECTOR OF NETWORK LABS</text>
    </g>
  </svg>`;
}

function CertificateCorner({ positionClass }) {
  return (
    <svg className={`cert-corner ${positionClass}`} viewBox="0 0 50 50" aria-hidden="true">
      <path d="M 4 4 L 44 4 M 4 4 L 4 44" stroke="#b98b2c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M 11 11 L 34 11 M 11 11 L 11 34" stroke="#c89f3c" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d="M 4 22 Q 22 22 22 4" stroke="#b98b2c" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <circle cx="11" cy="11" r="2.6" fill="#b98b2c" />
      <circle cx="25" cy="25" r="1.8" fill="#c89f3c" />
    </svg>
  );
}

function CertificateGoldSeal() {
  const points = Array.from({ length: 40 }, (_, i) => {
    const angle = (i * Math.PI) / 20;
    const radius = i % 2 === 0 ? 44 : 38;
    return `${(50 + Math.cos(angle) * radius).toFixed(2)},${(50 + Math.sin(angle) * radius).toFixed(2)}`;
  }).join(' ');

  return (
    <svg className="cert-seal-svg" viewBox="0 0 100 120" aria-hidden="true">
      <defs>
        <linearGradient id="modalGoldSeal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#9e731e" />
          <stop offset="40%" stopColor="#e6c465" />
          <stop offset="70%" stopColor="#c59730" />
          <stop offset="100%" stopColor="#855c11" />
        </linearGradient>
      </defs>
      <polygon points="28,74 18,116 36,106 46,118 52,74" fill="#123528" />
      <polygon points="48,74 54,118 64,106 82,116 72,74" fill="#0d261d" />
      <polygon points={points} fill="url(#modalGoldSeal)" stroke="#855c11" strokeWidth="1.2" />
      <circle cx="50" cy="50" r="32" fill="#fcf9f1" stroke="#855c11" strokeWidth="1" />
      <circle cx="50" cy="50" r="27" fill="url(#modalGoldSeal)" />
      <text x="50" y="45" textAnchor="middle" fontSize="7.5" fontWeight="800" letterSpacing="1" fill="#ffffff">NETWISE</text>
      <text x="50" y="57" textAnchor="middle" fontSize="12" fill="#ffffff">★</text>
      <text x="50" y="68" textAnchor="middle" fontSize="6.5" fontWeight="700" letterSpacing="0.8" fill="#ffffff">VERIFIED</text>
    </svg>
  );
}

function Challenges() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [solved, setSolved] = useState(loadSolved);
  const [showHint, setShowHint] = useState(false);
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [userName, setUserName] = useState('Network Engineer');
  const [profile] = useState(loadProfile);

  const currentChallenge = CHALLENGES[activeIdx];
  const isSolved = solved.includes(currentChallenge.id);
  const certMeta = getCertificateMeta(solved);

  useEffect(() => {
    const handleStorage = () => setSolved(loadSolved());
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    if (!certificateOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setCertificateOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [certificateOpen]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  const getCurrentSvgMarkup = () => buildCertificateSvg({
    recipientName: userName.trim() || 'Network Engineer',
    solvedCount: certMeta.count,
    totalCount: certMeta.total,
    rank: certMeta.rank,
    issuedDate: certMeta.issuedDate,
    credentialId: certMeta.credentialId,
  });

  const handleCertificatePrint = () => {
    const fileTitle = userName.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'Network-Practitioner';
    const svgMarkup = getCurrentSvgMarkup();
    const iframe = document.createElement('iframe');
    iframe.setAttribute('title', 'Certificate print');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const printDocument = iframe.contentWindow.document;
    printDocument.open();
    printDocument.write(`<!doctype html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Netwise-Certificate-${escapeXml(fileTitle)}</title>
          <style>
            @page { size: Letter landscape; margin: 0; }
            * { box-sizing: border-box; }
            html, body {
              width: 11in;
              height: 8.5in;
              margin: 0;
              padding: 0;
              overflow: hidden;
              background: #fcf9f1;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .cert-print-frame {
              width: 11in;
              height: 8.5in;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            .cert-print-frame svg {
              width: 100%;
              height: 100%;
              display: block;
            }
          </style>
        </head>
        <body>
          <div class="cert-print-frame">${svgMarkup}</div>
        </body>
      </html>`);
    printDocument.close();

    const cleanup = () => {
      if (iframe.parentNode) iframe.remove();
    };
    iframe.onload = () => {
      window.setTimeout(() => {
        iframe.contentWindow.onafterprint = cleanup;
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        window.setTimeout(cleanup, 1200);
      }, 120);
    };
  };

  const handleDownloadPng = () => {
    const svgMarkup = getCurrentSvgMarkup();
    const fileTitle = userName.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'Network-Engineer';
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 2200;
      canvas.height = 1700;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          URL.revokeObjectURL(url);
          if (!pngBlob) return;
          const pngUrl = URL.createObjectURL(pngBlob);
          const link = document.createElement('a');
          link.href = pngUrl;
          link.download = `Netwise-Certificate-${fileTitle}.png`;
          link.click();
          URL.revokeObjectURL(pngUrl);
          toast.success('High-resolution PNG certificate downloaded!', 'Export Complete');
        }, 'image/png');
      } else {
        URL.revokeObjectURL(url);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast.error('Could not render PNG image. Try Print / Save PDF instead.');
    };

    img.src = url;
  };

  const handleLaunchInSimulator = (challenge) => {
    sessionStorage.setItem('netwise.simulator.loadChallenge', JSON.stringify({
      challengeId: challenge.id,
      title: challenge.title,
      nodes: challenge.initialNodes,
      links: challenge.initialLinks,
      sourceId: challenge.sourceId,
      destId: challenge.destId,
    }));
    window.location.href = '/simulator?challenge=' + challenge.id;
  };

  return (
    <section className="page-shell challenges-page">
      <div className="page-heading">
        <div>
          <p className="section-kicker">HANDS-ON TROUBLESHOOTING</p>
          <h1>Fix the <span>Network</span></h1>
          <p>Solve real-world networking malfunctions: broken cables, misconfigured subnets, and routing loops.</p>
        </div>
        <div className="challenges-header-actions">
          <div className="challenge-progress-badge">
            <span>🏆 {solved.length} of {CHALLENGES.length} Solved</span>
          </div>
          {solved.length >= 1 && (
            <button
              type="button"
              className="button button-secondary cert-btn"
              onClick={() => {
                setCertificateOpen(true);
                playUiClick('fanfare');
                triggerConfetti({ particleCount: 110, spread: 100 });
              }}
            >
              🎓 View Certificate
            </button>
          )}
        </div>
      </div>

      {/* Challenge Navigation Tabs */}
      <div className="challenge-tabs">
        {CHALLENGES.map((ch, idx) => (
          <button
            key={ch.id}
            type="button"
            className={`challenge-tab ${activeIdx === idx ? 'is-active' : ''} ${solved.includes(ch.id) ? 'is-done' : ''}`}
            onClick={() => {
              setActiveIdx(idx);
              setShowHint(false);
            }}
          >
            <span className="ch-tab-num">{ch.level}</span>
            <span className="ch-tab-name">{ch.title}</span>
            {solved.includes(ch.id) && <span className="ch-check">✓</span>}
          </button>
        ))}
      </div>

      {/* Active Challenge Card */}
      <div className="challenge-card">
        <div className="challenge-card-top">
          <div className="ch-meta">
            <span className="ch-badge difficulty">{currentChallenge.difficulty}</span>
            <span className="ch-badge category">{currentChallenge.category}</span>
          </div>
          {isSolved && <span className="ch-solved-pill">✓ Solved</span>}
        </div>

        <h2>{currentChallenge.title}</h2>
        <p className="ch-brief">{currentChallenge.brief}</p>

        {/* Action Callout */}
        <div className="ch-action-box">
          <div className="ch-action-info">
            <h4>Ready to troubleshoot?</h4>
            <p>Load this broken scenario into the Simulator canvas to diagnose and fix it.</p>
          </div>
          <button
            className="button button-primary"
            type="button"
            onClick={() => handleLaunchInSimulator(currentChallenge)}
          >
            Launch in Simulator <span aria-hidden="true">→</span>
          </button>
        </div>

        {/* Hint toggle */}
        <div className="ch-hint-section">
          <button
            type="button"
            className="text-link hint-btn"
            onClick={() => setShowHint((h) => !h)}
          >
            {showHint ? '🙈 Hide troubleshooting hint' : '💡 Need a hint?'}
          </button>
          {showHint && (
            <div className="ch-hint-box" role="status">
              <strong>Hint:</strong> {currentChallenge.hint}
            </div>
          )}
        </div>

        {/* Pager */}
        <div className="ch-footer-pager">
          <button
            type="button"
            className="button button-secondary"
            disabled={activeIdx === 0}
            onClick={() => {
              setActiveIdx((i) => i - 1);
              setShowHint(false);
            }}
          >
            ← Previous Challenge
          </button>

          <button
            type="button"
            className="button button-secondary"
            disabled={activeIdx === CHALLENGES.length - 1}
            onClick={() => {
              setActiveIdx((i) => i + 1);
              setShowHint(false);
            }}
          >
            Next Challenge →
          </button>
        </div>
      </div>

      {/* Certificate Modal */}
      {certificateOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Certificate of Achievement"
          onClick={() => setCertificateOpen(false)}
        >
          <div className="certificate-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cert-header">
              <div className="cert-header-title-group">
                <h3>Certificate of Achievement</h3>
                <span className="cert-edit-tip">Click your name on the certificate to customize it</span>
              </div>
              <button
                type="button"
                className="cert-close-btn"
                onClick={() => setCertificateOpen(false)}
                aria-label="Close certificate"
              >
                ×
              </button>
            </div>

            <div className="certificate-canvas-sheet">
              {/* Subtle Radial Guilloche Watermark */}
              <svg className="cert-guilloche-bg" viewBox="0 0 440 440" aria-hidden="true">
                <g transform="translate(220,220)" stroke="#1e293b" fill="none">
                  <circle r="205" strokeWidth="1.5" />
                  <circle r="170" strokeWidth="1" strokeDasharray="6 6" />
                  <circle r="126" strokeWidth="1.2" />
                  <polygon points="0,-170 147,-85 147,85 0,170 -147,85 -147,-85" strokeWidth="1.2" />
                  <polygon points="0,-170 147,85 -147,85" strokeWidth="1" />
                  <polygon points="0,170 147,-85 -147,-85" strokeWidth="1" />
                </g>
              </svg>

              <div className="cert-border">
                <CertificateCorner positionClass="tl" />
                <CertificateCorner positionClass="tr" />
                <CertificateCorner positionClass="bl" />
                <CertificateCorner positionClass="br" />

                <div className="cert-top-block">
                  <div className="cert-crest-badge" aria-hidden="true">
                    <svg viewBox="0 0 44 44" width="38" height="38">
                      <circle cx="22" cy="22" r="20" fill="#15242e" stroke="#d4af37" strokeWidth="2" />
                      <circle cx="15" cy="26" r="3" fill="#e3c064" />
                      <circle cx="29" cy="26" r="3" fill="#e3c064" />
                      <circle cx="22" cy="15" r="3.2" fill="#e3c064" />
                      <line x1="22" y1="15" x2="15" y2="26" stroke="#e3c064" strokeWidth="1.5" />
                      <line x1="22" y1="15" x2="29" y2="26" stroke="#e3c064" strokeWidth="1.5" />
                      <line x1="15" y1="26" x2="29" y2="26" stroke="#e3c064" strokeWidth="1.5" />
                    </svg>
                  </div>
                  <div className="cert-watermark">NETWISE ACADEMY · NETWORK ENGINEERING</div>
                  <div className="cert-title">CERTIFICATE OF ACHIEVEMENT</div>
                  <div className="cert-divider" aria-hidden="true">
                    <span className="cert-divider-line" />
                    <span className="cert-divider-diamond" />
                    <span className="cert-divider-line" />
                  </div>
                  <div className="cert-subtitle">THIS CREDENTIAL IS PROUDLY PRESENTED TO</div>
                </div>

                <div className="cert-center-block">
                  <div className="cert-name-input-wrapper">
                    <input
                      type="text"
                      className="cert-recipient-name"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      placeholder="Your Name Here"
                      aria-label="Recipient name on certificate"
                    />
                  </div>

                  <div className="cert-body">
                    For demonstrated mastery and hands-on problem-solving in computer network
                    architecture, dynamic packet routing, CIDR subnet design, and live troubleshooting verification.
                  </div>

                  <div className="cert-stats">
                    <span className="cert-stat-pill">
                      LABS VERIFIED: <strong>{certMeta.count} / {certMeta.total}</strong>
                    </span>
                    <span className="cert-stat-pill">
                      RANK: <strong>{certMeta.rank.toUpperCase()}</strong>
                    </span>
                  </div>
                </div>

                <div className="cert-footer-row">
                  <div className="cert-meta-col">
                    <div className="cert-meta-label">DATE ISSUED</div>
                    <div className="cert-meta-val">{certMeta.issuedDate}</div>
                    <div className="cert-meta-label">CREDENTIAL ID</div>
                    <div className="cert-meta-code">{certMeta.credentialId}</div>
                  </div>

                  <div className="cert-seal">
                    <CertificateGoldSeal />
                  </div>

                  <div className="cert-signature">
                    <svg className="cert-sig-stroke" viewBox="0 0 210 38" aria-hidden="true">
                      <path
                        d="M 10 26 C 30 -2, 50 2, 60 22 C 70 36, 85 4, 100 16 C 118 28, 132 0, 148 18 C 162 28, 178 14, 198 18"
                        fill="none"
                        stroke="#15242e"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="sig-line" />
                    <span className="sig-name">Netwise Evaluation Engine</span>
                    <span className="sig-role">DIRECTOR OF NETWORK LABS</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="cert-actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={handleDownloadPng}
              >
                ⬇ Download PNG
              </button>
              <button
                type="button"
                className="button button-primary"
                onClick={handleCertificatePrint}
              >
                🖨️ Print / Save PDF
              </button>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setCertificateOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default Challenges;
export { CHALLENGES };
