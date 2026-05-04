export default {
  skillChart() {
    return cand_all.data?.map(d => ({ x: d.name, y: d.skill })) || [];
  },

  expChart() {
    return cand_all.data?.map(d => ({ x: d.name, y: d.experience })) || [];
  },

  projChart() {
    return cand_all.data?.map(d => ({ x: d.name, y: d.project })) || [];
  },
	
	rankChart() {
  return (cand_ranking_flow.data || [])
    .map(d => ({
      x: String(d.x || "Unknown"),
      y: +(Number(d.y || 0) * 100).toFixed(1)
    }))
    .sort((a, b) => b.y - a.y);
}
};