import { icon } from "../icons";
import { activeProfile, save, state } from "../store";
import { button, h, toast } from "../ui";

export function familyRows(edit: (id: string) => void): HTMLElement[] {
  const current = activeProfile();
  return state.profiles.map((p) => {
    const name = h("span", {}, p.name, h("small", {}, `${p.calendar === "lunar" ? "음력" : "양력"} ${p.year}.${p.month}.${p.day}`));
    const mark = h("b", { class: "avatar" }, [...p.name][0] ?? "");
    mark.setAttribute("aria-hidden", "true");
    const remove = () => {
      if (!confirm(`${p.name}님의 정보를 지울까요?\n이분의 운세 일기와 관상·손금 결과도 함께 지워집니다.`)) return;
      const profiles = state.profiles.filter((item) => item.id !== p.id);
      const diary = { ...state.diary };
      const cookies = { ...state.cookies };
      const discoveries = { ...state.discoveries };
      const mascotCache = { ...state.mascotCache };
      delete diary[p.id];
      delete cookies[p.id];
      delete discoveries[p.id];
      delete mascotCache[p.id];
      const activeId = state.activeId === p.id ? profiles[0]?.id ?? null : state.activeId;
      const next = { ...state, profiles, activeId, diary, cookies, discoveries, mascotCache };
      if (!save(next)) return;
      Object.assign(state, next);
      dispatchEvent(new Event(profiles.length ? "redraw" : "profiles-empty"));
      toast("가족 정보를 지웠어요.");
    };
    return h("details", { class: "row" },
      h("summary", {}, mark, name, h("em", {}, p.id === current?.id ? "보는 중" : ""), icon("go")),
      h("div", { class: "row-body" }, h("div", { class: "actions" },
        p.id === current?.id ? null : button("이 사람 보기", () => {
          if (!save({ ...state, activeId: p.id })) return;
          state.activeId = p.id;
          dispatchEvent(new Event("redraw"));
        }, "btn secondary"),
        button("고치기", () => edit(p.id), "btn secondary"),
        button("지우기", remove, "btn secondary"))));
  });
}
