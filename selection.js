const section = document.querySelector("#selection");
const controls = section.querySelector(".toggle");
const tiles = section.querySelector("#tiles");
const counts = section.querySelector("#counts");
const loss = section.querySelector("#loss");

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function badge(code) {
  const node = element("span", code);
  node.dataset.model = code;
  return node;
}

function setup({ columns, rows, tasks, models }) {
  const data = rows.map(row => Object.fromEntries(columns.map((key, i) => [key, row[i]])));
  const mean = key => (data.reduce((sum, row) => sum + row[key], 0) / data.length).toFixed(3);
  loss.append("Mean normalized return lost relative to each environment’s best model was ",
    element("strong", mean("rmse_pick_loss")), " for the RMSE pick and ",
    element("strong", mean("random_choice_loss")), " for a uniform random choice.");

  function draw() {
    const key = controls.querySelector(":checked").value;
    tiles.replaceChildren();
    for (const [profile, task] of Object.entries(tasks)) {
      const group = element("div", "");
      group.append(element("span", task));
      for (const row of data.filter(r => r.profile === profile)) {
        const tile = badge(row[key]);
        tile.className = "tile";
        tile.title = `${task}, seed ${row.environment_seed} · ${models[row[key]]}`;
        tile.setAttribute("role", "img");
        tile.setAttribute("aria-label", tile.title);
        group.append(tile);
      }
      tiles.append(group);
    }
    counts.replaceChildren(...Object.entries(models).map(([code, name]) => {
      const count = data.filter(row => row[key] === code).length;
      const line = element("div", "");
      line.append(badge(code), name, element("strong", `${count}/${data.length}`));
      return line;
    }));
  }

  controls.addEventListener("change", draw);
  draw();
}

fetch("data/env40_selection.json")
  .then(response => response.json())
  .then(setup)
  .catch(() => {
    controls.hidden = true;
    loss.textContent = "Couldn’t load the environment data. Reload to try again.";
  });
