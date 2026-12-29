// Only complete previous synthetic custom orders on the dedicated test servers.
module.exports = async function deliverSamples(seller) {
  await seller.evaluate(async () => {
    if (
      !["http://127.0.0.1:3100", "http://127.0.0.1:3200"].includes(
        location.origin,
      )
    )
      throw Error("test host required");
    const state = await fetch("/api/market").then((r) => r.json());
    if (state.u !== "seller" || !state.demo)
      throw Error("test seller required");
    for (const order of state.orders.filter(
      (o) =>
        o.custom &&
        o.stage >= 0 &&
        o.stage < 4 &&
        o.user === "buyer" &&
        o.shop === 0 &&
        ["نشانی آزمایشی", "نشانی نمونه تهران"].includes(o.address),
    )) {
      for (let stage = order.stage; stage < 4; stage++) {
        const res = await fetch("/api/market", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            op: "stage",
            key: order.id,
            stage,
            tracking: "DEMO-100",
          }),
        });
        if (!res.ok) throw Error(await res.text());
      }
    }
  });
};
