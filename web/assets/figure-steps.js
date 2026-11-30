(() => {
  const dialog = document.createElement("dialog");
  if (typeof dialog.showModal !== "function") return;

  dialog.className = "figure-steps-dialog";
  dialog.setAttribute("aria-label", "查看带编号的操作截图");
  dialog.setAttribute("aria-describedby", "figure-steps-caption");
  dialog.innerHTML = `
    <div class="figure-steps-bar">
      <button type="button" class="figure-steps-size" aria-pressed="false">原始尺寸</button>
      <form method="dialog"><button type="submit" autofocus>关闭</button></form>
    </div>
    <div class="figure-steps-scroll" role="region" tabindex="0" aria-label="截图，可滚动">
      <div class="figure-steps-board"></div>
    </div>
    <p class="figure-steps-caption" id="figure-steps-caption"></p>
  `;
  document.body.append(dialog);

  const board = dialog.querySelector(".figure-steps-board");
  const scroll = dialog.querySelector(".figure-steps-scroll");
  const caption = dialog.querySelector(".figure-steps-caption");
  const sizeButton = dialog.querySelector(".figure-steps-size");
  const resetSize = () => {
    board.style.width = "";
    sizeButton.setAttribute("aria-pressed", "false");
    sizeButton.textContent = "原始尺寸";
    scroll.scrollTo(0, 0);
  };

  sizeButton.addEventListener("click", () => {
    if (sizeButton.getAttribute("aria-pressed") === "true") {
      resetSize();
      return;
    }
    const image = board.querySelector("img");
    if (!image?.naturalWidth) return;
    board.style.width = `${image.naturalWidth}px`;
    sizeButton.setAttribute("aria-pressed", "true");
    sizeButton.textContent = "适应窗口";
  });

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[data-fig-steps]");
    if (!link) return;
    // Intercept only numbered screenshots. The existing lightbox handles other figures.
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();

    const image = link.querySelector("img").cloneNode();
    image.loading = "eager";
    const pins = [...link.querySelectorAll("span[aria-hidden]")].map((pin) => pin.cloneNode(true));
    board.replaceChildren(image, ...pins);
    caption.textContent = link.parentElement.querySelector("figcaption").textContent;
    resetSize();
    dialog.showModal();
  }, true);
})();
