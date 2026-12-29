// Undirected links represent simulated Bluetooth range.
const links = [
    ["Sender","Aman"], ["Sender","Priya"], ["Aman","Priya"],
    ["Aman","Kabir"], ["Priya","Kabir"], ["Priya","Neha"],
    ["Kabir","Bridge A"], ["Neha","Bridge B"]
];
const bridges = ["Bridge A","Bridge B"];

function simulate(payload, ttl = 3) {
    if (!Number.isInteger(ttl) || ttl < 0 || ttl > 10) throw Error("TTL must be 0–10");
    const graph = new Map();
    for (const [a,b] of links) {
        if (!graph.has(a)) graph.set(a, []);
        if (!graph.has(b)) graph.set(b, []);
        graph.get(a).push(b);
        graph.get(b).push(a);
    }
    // Each run tracks one immutable packet. Map membership suppresses loops.
    const seen = new Map([["Sender",{payload, ttl}]]);
    let frontier = ["Sender"];
    const rounds = [];
    let duplicates = 0;
    while (frontier.length) {
        const next = [], events = [];
        for (const from of frontier) {
            const copy = seen.get(from);
            if (!copy.ttl) continue;
            for (const to of graph.get(from)) {
                if (seen.has(to)) { duplicates++; continue; }
                seen.set(to,{payload:copy.payload, ttl:copy.ttl-1});
                events.push({from,to,ttl:copy.ttl-1});
                next.push(to);
            }
        }
        if (events.length) rounds.push(events);
        frontier = next; // New holders transmit only on the next round.
    }
    const arrivals = bridges.filter(b=>seen.has(b)).map(name=>({name,...seen.get(name)}));
    return {rounds,duplicates,arrivals};
}

async function deliver(arrivals, upload) {
    if (arrivals.length !== bridges.length) throw Error("Both bridges must receive this demo packet");
    const results = await Promise.allSettled(arrivals.map(copy=>upload(copy.payload)));
    if (results.some(r=>r.status!=="fulfilled"))
        throw Error("At least one upload failed. Check history and retry the SAME packet.");
    const replies = results.map(r=>r.value);
    if (!replies.every(r=>typeof r?.receipt==="string" && r.receipt &&
        r.receipt===replies[0].receipt && typeof r.replayed==="boolean") ||
        replies.every(r=>!r.replayed)) throw Error("Receipt mismatch. Check payment history.");
    return replies;
}
module.exports = {simulate,deliver,links,bridges};
