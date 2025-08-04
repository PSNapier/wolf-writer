const {
  Plugin,
  Setting,
  App,
  PluginSettingTab,
  ItemView,
  Notice,
  Modal,
  TextComponent,
} = require("obsidian");

class WolfWriterSettings {
  constructor() {
    this.fadeLengthSeconds = 3;
    this.fadeDelaySeconds = 1;
    this.enabled = true;
    this.sprintLengthMinutes = 5;
  }
}

class CustomSprintModal extends Modal {
  constructor(app, onSubmit) {
    super(app);
    this.onSubmit = onSubmit;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl("h2", { text: "Start Custom Sprint" });

    const inputContainer = contentEl.createDiv();
    const input = new TextComponent(inputContainer)
      .setPlaceholder("Enter sprint length in minutes")
      .setValue("25");

    const buttonContainer = contentEl.createDiv();
    buttonContainer.style.marginTop = "20px";

    const submitButton = buttonContainer.createEl("button", {
      text: "Start Sprint",
      cls: "mod-cta",
    });

    const cancelButton = buttonContainer.createEl("button", {
      text: "Cancel",
    });

    submitButton.addEventListener("click", () => {
      const minutes = parseFloat(input.getValue());
      this.onSubmit(minutes);
      this.close();
    });

    cancelButton.addEventListener("click", () => {
      this.close();
    });

    input.inputEl.focus();
    input.inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const minutes = parseFloat(input.getValue());
        this.onSubmit(minutes);
        this.close();
      }
    });
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}

class WolfWriterSettingsTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("h2", { text: "Wolf Writer Settings" });

    new Setting(containerEl)
      .setName("Fade Length")
      .setDesc("How long (in seconds) it takes for text to fully fade out")
      .addText((text) =>
        text
          .setPlaceholder("3")
          .setValue(this.plugin.settings.fadeLengthSeconds.toString())
          .onChange(async (value) => {
            this.plugin.settings.fadeLengthSeconds = parseFloat(value) || 3;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Fade Delay")
      .setDesc("How long (in seconds) to wait before starting to fade text")
      .addText((text) =>
        text
          .setPlaceholder("1")
          .setValue(this.plugin.settings.fadeDelaySeconds.toString())
          .onChange(async (value) => {
            this.plugin.settings.fadeDelaySeconds = parseFloat(value) || 1;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Sprint Length")
      .setDesc(
        "How long (in minutes) before automatically stopping the session"
      )
      .addText((text) =>
        text
          .setPlaceholder("25")
          .setValue(this.plugin.settings.sprintLengthMinutes.toString())
          .onChange(async (value) => {
            this.plugin.settings.sprintLengthMinutes = parseFloat(value) || 25;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Enable Wolf Writer")
      .setDesc("Toggle the text fading feature on/off")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enabled)
          .onChange(async (value) => {
            this.plugin.settings.enabled = value;
            this.plugin.updateStatusBar();
            await this.plugin.saveSettings();
          })
      );
  }
}

class WolfWriterPlugin extends Plugin {
  async onload() {
    console.log("Wolf Writer plugin loaded");

    // Load settings
    this.settings = Object.assign(
      new WolfWriterSettings(),
      await this.loadData()
    );

    // Add settings tab
    this.addSettingTab(new WolfWriterSettingsTab(this.app, this));

    // Add status bar item
    this.statusBarItem = this.addStatusBarItem();
    this.updateStatusBar();
    this.setupStatusBarClick();

    // Add commands to command palette
    this.addCommand({
      id: "toggle-wolf-writer",
      name: "Toggle Wolf Writer",
      callback: () => {
        this.toggleWolfWriter();
      },
    });

    this.addCommand({
      id: "start-custom-sprint",
      name: "Start Custom Sprint",
      callback: () => {
        this.startCustomSprint();
      },
    });

    // Initialize sprint timer
    this.sprintTimer = null;
    this.sprintStartTime = null;

    // TODO: Add event listeners for writing detection
    // TODO: Add CSS for text fading effects
  }

  updateStatusBar() {
    if (this.statusBarItem) {
      const text = this.settings.enabled ? "🐺On" : "🐺Off";
      this.statusBarItem.setText(text);
    }
  }

  toggleWolfWriter() {
    this.settings.enabled = !this.settings.enabled;

    if (this.settings.enabled) {
      this.startSprint();
      this.applyTextStyling();
    } else {
      this.stopSprint();
      this.removeTextStyling();
    }

    this.updateStatusBar();
    this.saveSettings();
  }

  applyTextStyling() {
    // Apply teal color to all editor content (debug mode)
    const DEBUG_TEAL_TEXT = true; // Set to false to disable teal text

    if (DEBUG_TEAL_TEXT) {
      const editors = document.querySelectorAll(".cm-editor");
      editors.forEach((editor) => {
        editor.style.setProperty("--wolf-writer-active", "true");
      });
    }
  }

  removeTextStyling() {
    // Remove teal color from all editor content
    const editors = document.querySelectorAll(".cm-editor");
    editors.forEach((editor) => {
      editor.style.setProperty("--wolf-writer-active", "false");
    });
  }

  startSprint() {
    this.sprintStartTime = Date.now();
    const sprintDurationMs = this.settings.sprintLengthMinutes * 60 * 1000;

    this.sprintTimer = setTimeout(() => {
      this.completeSprint();
    }, sprintDurationMs);
  }

  stopSprint() {
    if (this.sprintTimer) {
      clearTimeout(this.sprintTimer);
      this.sprintTimer = null;
    }
    this.sprintStartTime = null;
  }

  startCustomSprint() {
    const modal = new CustomSprintModal(this.app, (minutes) => {
      if (minutes && minutes > 0) {
        this.settings.sprintLengthMinutes = minutes;
        this.saveSettings();
        this.settings.enabled = true;
        this.startSprint();
        this.applyTextStyling();
        this.updateStatusBar();
        new Notice(`Starting ${minutes}-minute sprint! 🐺`, 3000);
      } else {
        new Notice("Please enter a valid number of minutes", 3000);
      }
    });
    modal.open();
  }

  completeSprint() {
    this.settings.enabled = false;
    this.removeTextStyling();
    this.updateStatusBar();
    this.saveSettings();

    // Show celebration popup
    new Notice(
      `🎉 Sprint complete! Great job writing for ${
        this.sprintStartTime
          ? Math.round((Date.now() - this.sprintStartTime) / 60000)
          : this.settings.sprintLengthMinutes
      } minutes! 🎉`,
      5000
    );

    this.stopSprint();
  }

  setupStatusBarClick() {
    if (this.statusBarItem) {
      this.statusBarItem.onClickEvent(() => {
        this.toggleWolfWriter();
      });
    }
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  onunload() {
    console.log("Wolf Writer plugin unloaded");
    this.stopSprint();
  }
}

module.exports = WolfWriterPlugin;
