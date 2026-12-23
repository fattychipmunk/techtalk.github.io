---
title: Self-Hosted DNS
date: 2026-11-28 9:00:00 +0800
tags: [homelab, docker, self-hosted, dns]
media_subpath: /assets/img
image:
  path: /headers/dns.webp
  alt: Showing a very simple DNS flow
  lqip: data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAASABIAAD/4QBMRXhpZgAATU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAAAEKADAAQAAAABAAAACAAAAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgACAAQAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMAFhYWFhYWJhYWJjYmJiY2STY2NjZJXElJSUlJXG9cXFxcXFxvb29vb29vb4aGhoaGhpycnJycr6+vr6+vr6+vr//bAEMBGx0dLSktTCkpTLd8Zny3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t//dAAQAAf/aAAwDAQACEQMRAD8A6eUXBB8rAPali84AeZj3qaigVj//2Q==%
---

DNS is one of those services that usually goes unnoticed until something stops working. Most of us rely on it every day to turn names like `google.com` into IP addresses, without giving much thought to where those answers come from.

For a typical home, the DNS service provided by an ISP or a public resolver is often enough. But as my homelab grew, I became more interested in managing internal names and controlling how DNS resolution works.

My path has been:

**Pi-hole → AdGuard Home → Pi-hole → Technitium DNS Server**

Currently, I am running Technitium in Docker on Raspberry Pi 2B hardware, use its built-in recursive resolver, and use Keepalived for DNS high availability (HA).

## Public DNS - The Simple Option

If all I need is dependable internet name resolution, public DNS is hard to beat. A few common choices are:

| Provider | Why choose it | IP to use |
| --- | --- | --- |
| Cloudflare | General-purpose DNS with a privacy focus | 1.1.1.1 <br> 1.0.0.1 |
| Google Public DNS | Straightforward public resolution | 8.8.8.8 <br> 8.8.4.4 |
| Quad9 | Security-focused blocking of known malicious domains | 9.9.9.9 <br> 149.112.112.112 |
| Cisco OpenDNS | DNS service with filtering options | 208.67.222.222 <br> 208.67.220.220|
| OpenDNS FamilyShield | Preconfigured adult-content filtering for families | 208.67.222.123 <br> 208.67.220.123 |

Is as simple as configure router or devices with any of the above, then largely forget about it. There's no extra server to patch, no storage to back up, and no local DNS service to keep running.

Public DNS does have a limitation for a homelab. It doesn't know about private device names that exist only on my network.  router might provide some local name resolution, but that depends on its capabilities.

Don't self-host DNS just because it's possible. Public DNS is a perfectly sensible choice for many homes.

## When Local DNS Becomes Useful

When only with one device, using IP makes more sense than to manage DNS server. But no one say no to use local DNS for one device anyway. ☺️

Once I have a NAS, hypervisor, containers, and other internal services, remembering IP addresses gets old.

Instead of using `192.168.1.20` to find a NAS, `192.168.1.254` for CCTV for example, I'd rather use a name such as `nas` or `cctv`.

Another example:
`https://192.168.1.20` or `https://nas`

A local DNS server lets you manage those names centrally. It can also provide caching, filtering, and more control over external name resolution.

But there's a trade-off. When my home depends on a self-hosted DNS server, an outage can make the internet *look* broken even when connectivity is fine. Updates, backups, monitoring, and recovery become my responsibility.

This is where HA comes in, I don't want my family to come asking "are you doing something to the Internet" when I am restarting the DNS server after patching. No, don't tell me to restart after "office" hour which can be 11pm or even midnight next day. I want my beauty sleep / rest. Restart can be automated and report by AI etc which I might look into it, for now is manual update and restart process.

## Pi-hole, AdGuard Home, and Technitium

I've spent time with all three. They overlap in what they can do, but their emphasis differs.

### All-Time Classic

[Pi-hole](https://pi-hole.net) gets recommended almost everywhere. v5 setup is more programming style as need to amend .conf file as options are not exposed much. With v6 released in Feb 2025, more options are exposed in the Expert mode but advanced DNS settings still need typing such as 'address=/lab.local/192.168.1.2' (for example, pointing *.lab.local to 192.168.1.2). Scheduled monthly updates and maintain by a few core maintainers.

What I like:
- Dashboard showing bar graph on the stats, CPU load, memory usage.
![Pi-hole Dashboard](/posts/self-host-dns/pi-hole-dashboard.webp){: w="1280" h="800"}
- Ablility to display a terminal style stats to any size of LCD / Monitor via [PADD](https://github.com/pi-hole/PADD) (an official shell script) which is cool.
![Pi-hole PADD](/posts/self-host-dns/pi-hole-padd.webp){: w="808" h="523"}

### Family Oriented

[AdGuard Home](https://adguard.com/en/adguard-home/overview.html) released v1.0.0 in Nov 2026 which they deem to be much better and improved over v0.x. I can't commend much on v1 as I used v0.x and since then switched and not use so far. Frequent updates (less than a month) and maintain by AdGuard company.
![AdGuard Before & After](/posts/self-host-dns/adguard-home-before-after.webp){: w="1350" h="1184"}

What I like:
- Blocked services such as YouTube, TikTok, Twitch etc can be as easy as toggle ON/OFF without adding blocklist or regex block by domain.
![AdGuard Home Blocked Services](/posts/self-host-dns/adguard-home-blocked-services.webp){: w="1280" h="800"}
- Enabling browsing security & parental control web services will show user a nice block page rather than drop connection.
![AdGuard Home General Settings](/posts/self-host-dns/adguard-home-general-settings.webp){: w="1231" h="628"}
![AdGuard Home Blocked Page](/posts/self-host-dns/adguard-home-blocked-page.webp){: w="1127" h="745"}

### Full-Blown DNS

[Technitium](https://technitium.com/dns/) offers authoritative DNS zones, a built-in recursive resolver, caching, and optional DNS filtering. 1st time using this. Updates is more of when there is issues to fix, can be 4 months later or in a single month 2 to 3 and is maintain by a sole developer.

What I like:
- DNS feature, click and add Zoness & records just like managing DNS in any domain providers (Cloudflare / Namecheap / GoDaddy etc). Yeah no programming style / manual inputs.
![Technitium Zone](/posts/self-host-dns/technitium-zone.webp){: w="850" h="393"}
- Clustering which login to any node and able to view the whole cluster combined or any individual node stats.
![Technitium Clustering](/posts/self-host-dns/technitium-clustering.webp){: w="1417" h="482"}
- Nice theme [technitium-console](https://github.com/byGarcia/technitium-console) which shows more stats than Pi-hole & AdGuard Home, I love stats!
![Technitium-Console Theme](/posts/self-host-dns/technitium-console-theme.webp){: w="1440" h="900"}
- Save cache to disk, want the fastest response as possible even after restart

## My DNS Journey

I started with Pi-hole before ADGuard Home was developed, on a single raspi, with LCD attached running PADD.

Moved to AdGuard Home on two raspi for my family with the ease of one-click block services. Blocking services on Pi-hole need to get block list which is quite a hassle to me. AdGuard Home was in 0.x built and certain logs quite slow to load. Stopped using before v1.x release which they deem to be better.

Returned to Pi-hole for the pretty graphs with the same two raspi & create 3rd in container but the one-way sync (fix primary, meaning if this primary down, secondary takes over, any changes to the new primary will be overwritten by the original primary unless I change the config sync to the new primary) and logging into each Pi-hole to look at the stats (same with ADGuard Home too) make me search for something better.

With the help of AI, search around & found Technitium that has clustering function. Spin up in docker (yes, with docker is much easier to create and destroy without installing natively which create a mess). Like the clustering feature and it solve my syncing issue - main primary down, another takes over become primary, any changes made will be sync to main primary when it back operation.

Less manual, more "automated".

For someone whose main requirement is blocking Ads across a few household devices, I'd still happily point them toward Pi-hole or AdGuard Home as Technitium native Ads blocking is simple and requires installing plugin for advance blocking which complicated matters.

## My Current Setup

At a high level, my DNS environment uses:

| Component | My setup |
| --- | --- |
| Hardware | Raspberry Pi 2 Model B |
| Deployment | Docker |
| DNS software | Technitium DNS Server |
| External DNS resolution | Built-in recursion |
| Availability | Keepalived |

### Reusing Raspberry Pi Hardware

The Raspberry Pi 2B is old by current standards, but repurposing existing hardware is part of what I enjoy about homelabbing. DNS can be a relatively modest workload, although performance, memory, storage reliability, and container architecture compatibility still matter.

Docker makes the service easier to package and manage, provided its configuration and data are stored persistently. The exact image and version must also support the Pi's operating system and CPU architecture.

### Why Built-In Recursion?

I want my privacy.

ISP and the public DNS will know my traffic, unless I use VPN.
![DNS Forwarder](/posts/self-host-dns/dns-forwarder.webp){: w="961" h="411"}

Only ISP knows my traffic unless I use VPN. Don't need Google / Cloudflare etc to know too right.
![DNS Forwarder](/posts/self-host-dns/dns-recursive.webp){: w="774" h="407"}

Do a test to know who knows your traffic: [DNS Leak](https://dnsleaktest.com)

Pi-hole & AdGuard Home needs Unbound whereas Technitium has in-built recursive resolver.
- user → pi-hole / adguard home (port 53) → Unbound (port 5353) → Internet
- user → technitium (port 53) → Internet

### Why Keepalived?

Experienced couple of times, enough is enough. Family complained no Internet, youtube video pause loading, why mobile changed to 5G connection and many more.

With a single DNS server, not able to update host or even update the DNS app itself without causing outage.

Keepalived can provide a shared virtual IP address that moves between eligible nodes when a failure is detected. Clients continue pointing at the same DNS address rather than needing to be reconfigured.
![Keepalived](/posts/self-host-dns/keepalived.webp){: w="1536" h="1024"}

> **No more complains after that. Worth the effort? Absolutely!**
{: .prompt-info}

## What I've Learned

A few principles have become clearer through these experiments:

1. **Start with the requirement.** Public DNS is often enough; local DNS is useful when you actually need internal names and more control.
2. **Don't confuse filtering with DNS management.** Pi-hole and AdGuard Home excel at filtering, while Technitium offers broader DNS-server functionality.
3. **Availability is part of the design.** If everything relies on your DNS server, consider what happens when it stops responding.
4. **Older hardware can still have a purpose.** Just be realistic about compatibility, reliability, and performance.
5. **Complexity should earn its place.** A homelab is for learning, but a more elaborate setup isn't automatically a better one.

## Final Thoughts

My journey from Pi-hole to AdGuard Home, back to Pi-hole, and finally Technitium reflects how my interests and homelab requirements have evolved.

If you want simple, low-maintenance DNS, public resolvers remain an excellent option. If you mainly want network-wide ad blocking, Pi-hole or AdGuard Home may be all you need. If you want to explore authoritative DNS zones and built-in recursion, Technitium is worth a look.

For me, running Technitium in Docker on Raspberry Pi 2B hardware, with Keepalived handling the availability side, has been a useful infrastructure project as much as a DNS solution.

**The goal isn't the most complicated setup. It's a setup that meets the need, stays manageable, and teaches me something along the way.**

---

*Technical walkthrough:* I'll keep the Docker deployment, recursive DNS settings, local zones, Keepalived configuration, health checks, and failover tests in [Tech Talk Wiki](https://wiki.jcr7.net) so the procedures can be updated independently of this article.