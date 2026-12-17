
    const STORAGE_PREFIX = "maple_boss_split_v1:";

    const state = {
      priceMode: localStorage.getItem(STORAGE_PREFIX + "priceMode") || "gross",
      amount: Number(localStorage.getItem(STORAGE_PREFIX + "amount") || 1000000000),
      sellerFee: Number(localStorage.getItem(STORAGE_PREFIX + "sellerFee") ?? 0.03),
      ratioMode: localStorage.getItem(STORAGE_PREFIX + "ratioMode") || "even",
      tariffRate: 0.10,
      members: (() => {
        try {
          const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + "members"));
          if (Array.isArray(saved) && saved.length >= 1) {
            const sumW = saved.reduce((a, b) => a + (Number(b.weight) || 0), 0);
            const looksLikeOldWeights = sumW > 0 && sumW < 20;
            return saved.map((m, idx) => ({
              ...m,
              name: cleanSavedName(m.name, !!m.isLeader),
              tariffMode: m.tariffMode || (m.crossServer ? "shared" : "same"),
              weight: looksLikeOldWeights
                ? (idx === 0
                    ? Math.round((100 / saved.length) * 10) / 10
                    : Math.round((100 / saved.length) * 10) / 10)
                : (Number(m.weight) ?? 0)
            }));
          }
        } catch {}
        return [
          { id: 1, name: "", isLeader: true, tariffMode: "same", recvFee: 0.03, weight: 50 },
          { id: 2, name: "", isLeader: false, tariffMode: "shared", recvFee: 0.05, weight: 50 }
        ];
      })()
    };

    function saveKey(k, v) {
      localStorage.setItem(STORAGE_PREFIX + k, typeof v === "string" ? v : JSON.stringify(v));
    }

    /* 저장된 이름이 예전 기본값(파티장 (나), 파티원 1…)이면 빈 아이디로 취급 */
    function cleanSavedName(name, isLeader) {
      const raw = String(name ?? "").trim();
      if (!raw) return "";
      if (isLeader && /^파티장(\s*\(나\))?$/.test(raw)) return "";
      if (/^파티원\s*\d+$/.test(raw)) return "";
      return raw;
    }

    /* 아이디가 없으면 역할 이름으로 대신 표시 */
    function memberLabel(m, idx) {
      const raw = String(m.name || "").trim();
      if (raw) return raw;
      return m.isLeader ? "파티장" : `파티원 ${idx}`;
    }

    function memberRoleLabel(m, idx) {
      return m.isLeader ? "파티장" : `파티원 ${idx}`;
    }

    function fmtNum(n) {
      return Math.round(n).toLocaleString("ko-KR");
    }

    function fmtKorean(n) {
      n = Math.round(n);
      if (n <= 0) return "0 메소";
      const eok = Math.floor(n / 100000000);
      const man = Math.floor((n % 100000000) / 10000);
      const rest = n % 10000;
      let out = [];
      if (eok > 0) out.push(eok.toLocaleString("ko-KR") + "억");
      if (man > 0) out.push(man.toLocaleString("ko-KR") + "만");
      if (eok === 0 && rest > 0) out.push(rest.toLocaleString("ko-KR"));
      return out.join(" ") + " 메소";
    }

    function parseAmount(str) {
      const digits = String(str).replace(/[^\d]/g, "");
      return digits ? Number(digits) : 0;
    }

    function renderMembers() {
      const list = document.getElementById("memberList");
      list.innerHTML = "";

      state.members.forEach((m, idx) => {
        const row = document.createElement("div");
        row.className = "member-row";

        const top = document.createElement("div");
        top.className = "member-top";

        const tag = document.createElement("span");
        tag.className = "role-tag " + (m.isLeader ? "role-leader" : "role-member");
        tag.textContent = memberRoleLabel(m, idx);

        // 아이디(캐릭터 닉네임) 입력 칸
        const idField = document.createElement("label");
        idField.className = "id-field" + (String(m.name || "").trim() ? " filled" : "");

        const idLabel = document.createElement("span");
        idLabel.className = "id-label";
        idLabel.textContent = "아이디";
        idField.appendChild(idLabel);

        const nameInput = document.createElement("input");
        nameInput.type = "text";
        nameInput.value = m.name || "";
        nameInput.placeholder = m.isLeader ? "캐릭터 아이디 (비우면 파티장)" : `캐릭터 아이디 (비우면 파티원 ${idx})`;
        nameInput.maxLength = 20;
        nameInput.autocomplete = "off";
        nameInput.spellcheck = false;
        nameInput.setAttribute("aria-label", memberRoleLabel(m, idx) + " 캐릭터 아이디");
        nameInput.addEventListener("input", (e) => {
          m.name = e.target.value;
          idField.classList.toggle("filled", !!e.target.value.trim());
          saveKey("members", state.members);
          calculate();
        });
        nameInput.addEventListener("change", (e) => {
          const v = e.target.value.trim();
          m.name = v;
          e.target.value = v;
          idField.classList.toggle("filled", !!v);
          saveKey("members", state.members);
          calculate();
        });
        idField.appendChild(nameInput);

        top.appendChild(tag);
        top.appendChild(idField);

        if (!m.isLeader && state.members.length > 2) {
          const del = document.createElement("button");
          del.type = "button";
          del.className = "del-btn";
          del.textContent = "✕";
          del.title = "삭제";
          del.addEventListener("click", () => {
            state.members.splice(idx, 1);
            saveKey("members", state.members);
            renderMembers();
            calculate();
          });
          top.appendChild(del);
        }

        row.appendChild(top);

        const ctrls = document.createElement("div");
        ctrls.className = "member-controls";

        const leftGroup = document.createElement("div");
        leftGroup.className = "ctrl-group";

        if (!m.isLeader) {
          const srvSel = document.createElement("select");
          srvSel.className = "mini-select";
          srvSel.style.fontWeight = "600";
          if (m.tariffMode === "same") {
            srvSel.style.background = "var(--green-soft)";
            srvSel.style.color = "var(--green)";
            srvSel.style.borderColor = "transparent";
          } else {
            srvSel.style.background = "var(--warn-soft)";
            srvSel.style.color = "var(--warn)";
            srvSel.style.borderColor = "transparent";
          }
          srvSel.innerHTML = `
            <option value="same" ${m.tariffMode === "same" ? "selected" : ""}>🏠 같은 서버 (관세 0%)</option>
            <option value="shared" ${m.tariffMode === "shared" ? "selected" : ""}>🌐 타서버 · 관세 공동부담</option>
            <option value="self" ${m.tariffMode === "self" ? "selected" : ""}>🌐 타서버 · 관세 본인부담</option>
          `;
          srvSel.addEventListener("change", (e) => {
            m.tariffMode = e.target.value;
            saveKey("members", state.members);
            renderMembers();
            calculate();
          });
          leftGroup.appendChild(srvSel);

          const feeSel = document.createElement("select");
          feeSel.className = "mini-select";
          feeSel.innerHTML = `
            <option value="0.05" ${m.recvFee === 0.05 ? "selected" : ""}>수수료 5% (일반)</option>
            <option value="0.03" ${m.recvFee === 0.03 ? "selected" : ""}>수수료 3% (MVP·PC방)</option>
            <option value="0" ${m.recvFee === 0 ? "selected" : ""}>수수료 0%</option>
          `;
          feeSel.addEventListener("change", (e) => {
            m.recvFee = Number(e.target.value);
            saveKey("members", state.members);
            calculate();
          });
          leftGroup.appendChild(feeSel);
        } else {
          const info = document.createElement("span");
          info.style.fontSize = "0.76rem";
          info.style.color = "var(--muted)";
          info.textContent = "아이템 판매 후 정산금 송금";
          leftGroup.appendChild(info);
        }

        ctrls.appendChild(leftGroup);

        if (state.ratioMode === "custom") {
          const wBox = document.createElement("div");
          wBox.className = "weight-box";
          wBox.innerHTML = `<span>비율</span>`;
          const wIn = document.createElement("input");
          wIn.type = "number";
          wIn.min = "0";
          wIn.max = "100";
          wIn.step = "1";
          wIn.value = m.weight;
          wIn.style.width = "62px";
          wIn.addEventListener("input", (e) => {
            m.weight = Math.max(0, Number(e.target.value) || 0);
            saveKey("members", state.members);
            calculate();
          });
          wBox.appendChild(wIn);
          const pctUnit = document.createElement("span");
          pctUnit.textContent = "%";
          wBox.appendChild(pctUnit);
          ctrls.appendChild(wBox);
        }

        row.appendChild(ctrls);
        list.appendChild(row);
      });
    }

    let lastCopyText = "";

    function calculate() {
      const distributable = state.priceMode === "gross"
        ? Math.round(state.amount * (1 - state.sellerFee))
        : Math.round(state.amount);

      document.getElementById("distributableDisplay").textContent = fmtNum(distributable) + " 메소";
      document.getElementById("partyCountLabel").textContent = `총 ${state.members.length}명`;

      const weights = state.members.map(m => state.ratioMode === "even" ? 1 : (Number(m.weight) || 0));

      const pctAlert = document.getElementById("pctAlert");
      const pctAlertText = document.getElementById("pctAlertText");
      const evenPctBtn = document.getElementById("evenPctBtn");
      let pctInvalid = false;

      if (state.ratioMode === "custom") {
        const sumPct = Math.round(weights.reduce((a, b) => a + b, 0) * 100) / 100;
        pctAlert.style.display = "flex";
        if (Math.abs(sumPct - 100) < 0.01) {
          pctAlert.style.background = "var(--green-soft)";
          pctAlert.style.color = "var(--green)";
          pctAlertText.textContent = "✓ 비율 합계 100% 확인됨";
          evenPctBtn.style.display = "none";
        } else {
          pctInvalid = true;
          pctAlert.style.background = "var(--warn-soft)";
          pctAlert.style.color = "var(--danger)";
          const diff = Math.round((100 - sumPct) * 100) / 100;
          const diffStr = diff > 0 ? `${diff}% 부족` : `${Math.abs(diff)}% 초과`;
          pctAlertText.textContent = `⚠️ 현재 합계 ${sumPct}% (${diffStr}) — 100%가 되도록 다시 확인해 주세요!`;
          evenPctBtn.style.display = "inline-block";
        }
      } else {
        pctAlert.style.display = "none";
      }

      let denom = 0;
      state.members.forEach((m, i) => {
        const w = weights[i];
        if (m.isLeader) {
          denom += w;
        } else {
          const f = m.recvFee;
          const t = m.tariffMode === "shared" ? state.tariffRate : 0;
          denom += (w * (1 + t)) / (1 - f);
        }
      });

      const unitNet = denom > 0 ? distributable / denom : 0;
      const results = [];
      let totalTariffPaid = 0;
      let totalLeaderCostAndKeep = 0;

      state.members.forEach((m, i) => {
        const w = weights[i];
        if (m.isLeader) {
          results.push({ m, w, label: memberLabel(m, i), roleLabel: memberRoleLabel(m, i), listPrice: 0, tariff: 0, leaderCost: 0, finalRecv: 0 });
        } else {
          const f = m.recvFee;
          const isCross = m.tariffMode !== "same";
          const t = isCross ? state.tariffRate : 0;
          let listPrice = 0;
          let tariff = 0;
          let leaderCost = 0;

          if (m.tariffMode === "self") {
            leaderCost = Math.floor((unitNet * w) / (1 - f));
            listPrice = Math.floor(leaderCost / (1 + t));
            tariff = leaderCost - listPrice;
          } else {
            const targetRecv = unitNet * w;
            listPrice = Math.floor(targetRecv / (1 - f));
            tariff = Math.round(listPrice * t);
            leaderCost = listPrice + tariff;
          }

          const finalRecv = Math.round(listPrice * (1 - f));
          totalTariffPaid += tariff;
          totalLeaderCostAndKeep += leaderCost;
          results.push({ m, w, label: memberLabel(m, i), roleLabel: memberRoleLabel(m, i), listPrice, tariff, leaderCost, finalRecv });
        }
      });

      const leaderRes = results.find(r => r.m.isLeader);
      if (leaderRes) {
        leaderRes.finalRecv = Math.max(0, distributable - totalLeaderCostAndKeep);
        totalLeaderCostAndKeep += leaderRes.finalRecv;
      }

      const sumFinalRecv = results.reduce((acc, r) => acc + r.finalRecv, 0);
      const totalLoss = Math.max(0, distributable - sumFinalRecv);

      const displayUnit = leaderRes ? leaderRes.finalRecv : unitNet;
      document.getElementById("unitNetDisplay").textContent = fmtNum(displayUnit);
      document.getElementById("unitNetKorean").textContent = fmtKorean(displayUnit);
      document.getElementById("totalLossDisplay").textContent = fmtNum(totalLoss);
      document.getElementById("tariffSumDisplay").textContent = `이 중 타서버 관세 ${fmtNum(totalTariffPaid)}`;
      document.getElementById("verifyTotal").textContent = fmtNum(totalLeaderCostAndKeep) + " 메소";

      const container = document.getElementById("resultsContainer");
      container.innerHTML = "";

      if (pctInvalid) {
        const warnBanner = document.createElement("div");
        warnBanner.style.cssText = "padding:12px; border-radius:10px; background:var(--warn-soft); color:var(--danger); font-size:0.84rem; font-weight:700; margin-bottom:10px; text-align:center;";
        warnBanner.textContent = "⚠️ 파티원 비율 합계가 100%가 아닙니다. 비율을 다시 확인해 주세요!";
        container.appendChild(warnBanner);
      }

      const copyLines = [
        `[보스 분배금 정산] 총 ${fmtKorean(distributable)}`
      ];

      results.forEach((r) => {
        const card = document.createElement("div");
        card.className = "result-card" + (r.m.isLeader ? " leader-res" : "");

        if (r.m.isLeader) {
          const hasId = !!String(r.m.name || "").trim();
          card.innerHTML = `
            <div class="res-head">
              <div class="res-name">👑 ${escapeHtml(r.label)}${hasId ? ` <span class="res-role">파티장</span>` : ""}</div>
              <div class="res-final">${fmtNum(r.finalRecv)}</div>
            </div>
            <div class="res-details">
              <div class="res-line"><span>최종 보유액 (송금 후 잔액)</span><strong>${fmtKorean(r.finalRecv)}</strong></div>
            </div>
          `;
          copyLines.push(`- ${r.label}${hasId ? " (파티장)" : ""}: 최종 보유 ${fmtNum(r.finalRecv)} (${fmtKorean(r.finalRecv)})`);
        } else {
          const isCross = r.m.tariffMode !== "same";
          const srvBadge = r.m.tariffMode === "shared"
            ? "타서버·공동부담"
            : r.m.tariffMode === "self"
              ? "타서버·본인부담"
              : "같은서버";
          const feePct = Math.round(r.m.recvFee * 100);
          const hasId = !!String(r.m.name || "").trim();
          card.innerHTML = `
            <div class="res-head">
              <div class="res-name">${escapeHtml(r.label)}${hasId ? ` <span class="res-role">${r.roleLabel}</span>` : ""} <span class="res-meta">(${srvBadge} · 수수료 ${feePct}%)</span></div>
              <div class="res-final">${fmtNum(r.finalRecv)}</div>
            </div>
            <div class="res-details">
              <div class="res-line"><span>경매장 등록가 (올릴 금액)</span><strong>${fmtNum(r.listPrice)} 메소</strong></div>
              ${isCross ? `<div class="res-line"><span>파티장 구매총액 (관세 ${fmtNum(r.tariff)} 포함)</span><strong>${fmtNum(r.leaderCost)} 메소</strong></div>` : ""}
              <div class="res-line"><span>파티원 실수령액</span><span>${fmtKorean(r.finalRecv)}</span></div>
            </div>
          `;
          copyLines.push(`- ${r.label}${hasId ? ` (${r.roleLabel} · ${srvBadge})` : ` (${srvBadge})`}: 경매장 ${fmtNum(r.listPrice)} 등록 → 실수령 ${fmtNum(r.finalRecv)}`);
        }

        container.appendChild(card);
      });

      lastCopyText = copyLines.join("\n");
      const copyBox = document.getElementById("copyBox");
      if (copyBox) copyBox.value = lastCopyText;
    }

    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
    }

    function syncUI() {
      document.querySelectorAll("#priceModeSeg button").forEach(b => {
        b.classList.toggle("active", b.dataset.mode === state.priceMode);
      });
      document.getElementById("amountLabel").textContent =
        state.priceMode === "gross" ? "경매장 판매가 (메소)" : "수수료 뗀 실수령액 (메소)";
      document.getElementById("sellerFeeWrap").style.display = state.priceMode === "gross" ? "block" : "none";

      document.querySelectorAll("#sellerFeeSeg button").forEach(b => {
        b.classList.toggle("active", Number(b.dataset.fee) === state.sellerFee);
      });

      document.querySelectorAll("#ratioModeSeg button").forEach(b => {
        b.classList.toggle("active", b.dataset.ratio === state.ratioMode);
      });
    }

    // Event bindings
    const amountInput = document.getElementById("amountInput");
    amountInput.value = fmtNum(state.amount);
    amountInput.addEventListener("input", (e) => {
      state.amount = parseAmount(e.target.value);
      e.target.value = state.amount ? fmtNum(state.amount) : "";
      saveKey("amount", state.amount);
      calculate();
    });

    document.querySelectorAll(".quick-pills .pill[data-add]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.amount += Number(btn.dataset.add);
        amountInput.value = fmtNum(state.amount);
        saveKey("amount", state.amount);
        calculate();
      });
    });

    document.getElementById("resetAmtBtn").addEventListener("click", () => {
      state.amount = 0;
      amountInput.value = "";
      saveKey("amount", 0);
      calculate();
    });

    document.querySelectorAll("#priceModeSeg button").forEach(b => {
      b.addEventListener("click", () => {
        state.priceMode = b.dataset.mode;
        saveKey("priceMode", state.priceMode);
        syncUI();
        calculate();
      });
    });

    document.querySelectorAll("#sellerFeeSeg button").forEach(b => {
      b.addEventListener("click", () => {
        state.sellerFee = Number(b.dataset.fee);
        saveKey("sellerFee", state.sellerFee);
        syncUI();
        calculate();
      });
    });

    document.querySelectorAll("#ratioModeSeg button").forEach(b => {
      b.addEventListener("click", () => {
        state.ratioMode = b.dataset.ratio;
        saveKey("ratioMode", state.ratioMode);
        syncUI();
        renderMembers();
        calculate();
      });
    });

    function distributeEvenPercentages() {
      const n = state.members.length;
      const base = Math.floor(100 / n);
      let rem = 100 - base * n;
      state.members.forEach((m, i) => {
        m.weight = base + (i < rem ? 1 : 0);
      });
      saveKey("members", state.members);
    }

    document.getElementById("evenPctBtn").addEventListener("click", () => {
      distributeEvenPercentages();
      renderMembers();
      calculate();
    });

    document.getElementById("addMemberBtn").addEventListener("click", () => {
      state.members.push({
        id: Date.now(),
        name: "",
        isLeader: false,
        tariffMode: "same",
        recvFee: 0.05,
        weight: 0
      });
      saveKey("members", state.members);
      renderMembers();
      calculate();
    });

    document.getElementById("copyBox").addEventListener("focus", (e) => {
      e.target.select();
    });

    syncUI();
    renderMembers();
    calculate();
  