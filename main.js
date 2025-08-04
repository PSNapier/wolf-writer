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
    this.fadeLengthSeconds = 10;
    this.fadeDelaySeconds = 0;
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
    const title = contentEl.createEl("h2", { text: "Start Custom Sprint" });
    title.style.margin = "0 0 10px 0"; // Reduce margins
    title.style.padding = "0"; // Remove padding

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
    cancelButton.style.marginLeft = "1em"; // Add spacing between buttons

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
            this.plugin.settings.fadeLengthSeconds = parseFloat(value);
            await this.plugin.saveSettings();
          })
      );

    //     new Setting(containerEl)
    //       .setName("Fade Delay")
    //       .setDesc("How long (in seconds) to wait before starting to fade text")
    //       .addText((text) =>
    //         text
    //           .setPlaceholder("1")
    //           .setValue(this.plugin.settings.fadeDelaySeconds.toString())
    //           .onChange(async (value) => {
    //             this.plugin.settings.fadeDelaySeconds = parseFloat(value) || 1;
    //             await this.plugin.saveSettings();
    //           })
    //       );

    //     new Setting(containerEl)
    //       .setName("Sprint Length")
    //       .setDesc(
    //         "How long (in minutes) before automatically stopping the session"
    //       )
    //       .addText((text) =>
    //         text
    //           .setPlaceholder("25")
    //           .setValue(this.plugin.settings.sprintLengthMinutes.toString())
    //           .onChange(async (value) => {
    //             this.plugin.settings.sprintLengthMinutes = parseFloat(value) || 25;
    //             await this.plugin.saveSettings();
    //           })
    //       );

    //     new Setting(containerEl)
    //       .setName("Enable Wolf Writer")
    //       .setDesc("Toggle the text fading feature on/off")
    //       .addToggle((toggle) =>
    //         toggle
    //           .setValue(this.plugin.settings.enabled)
    //           .onChange(async (value) => {
    //             this.plugin.settings.enabled = value;
    //             this.plugin.updateStatusBar();
    //             await this.plugin.saveSettings();
    //           })
    //       );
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
    this.sprintCountdownInterval = null;

    // Initialize fade timers
    this.delayTimer = null;
    this.fadeInterval = null;

    // Add event listeners for writing detection
    this.setupTypingDetection();
  }

  updateStatusBar() {
    if (this.statusBarItem) {
      let text = this.settings.enabled ? "🐺On" : "🐺Off";

      // Show sprint countdown if active
      if (this.sprintTimer && this.sprintStartTime) {
        const elapsedMs = Date.now() - this.sprintStartTime;
        const totalMs = this.settings.sprintLengthMinutes * 60 * 1000;
        const remainingMs = Math.max(0, totalMs - elapsedMs);
        const remainingMinutes = Math.floor(remainingMs / 60000);
        const remainingSeconds = Math.floor((remainingMs % 60000) / 1000);
        text = `🐺${remainingMinutes}:${remainingSeconds
          .toString()
          .padStart(2, "0")}`;
      }

      this.statusBarItem.setText(text);
    }
  }

  toggleWolfWriter() {
    this.settings.enabled = !this.settings.enabled;

    if (this.settings.enabled) {
      this.applyTextStyling();
      this.setContentOpacity(1);
    } else {
      this.removeTextStyling();
      this.clearFadeTimers();
      this.setContentOpacity(1);
    }

    this.updateStatusBar();
    this.saveSettings();
  }

  applyTextStyling() {
    // Apply teal color to all editor content (debug mode)
    const DEBUG_TEAL_TEXT = false; // Set to false to disable teal text

    if (DEBUG_TEAL_TEXT) {
      const editors = document.querySelectorAll(".cm-editor");
      editors.forEach((editor) => {
        editor.style.setProperty("--wolf-writer-active", "true");
      });
    }

    // Set opacity to 1 for content containers
    const contentContainers = document.querySelectorAll(".cm-contentContainer");
    contentContainers.forEach((container) => {
      container.style.opacity = "1";
    });
  }

  removeTextStyling() {
    // Remove teal color from all editor content
    const editors = document.querySelectorAll(".cm-editor");
    editors.forEach((editor) => {
      editor.style.setProperty("--wolf-writer-active", "false");
    });

    // Reset opacity for content containers
    const contentContainers = document.querySelectorAll(".cm-contentContainer");
    contentContainers.forEach((container) => {
      container.style.opacity = "1";
    });
  }

  setContentOpacity(opacity) {
    const contentContainers = document.querySelectorAll(".cm-contentContainer");

    contentContainers.forEach((container, index) => {
      container.style.opacity = opacity.toString();
    });
  }

  setupTypingDetection() {
    const handleKeyPress = (event) => {
      if (this.settings.enabled && event.target.closest(".cm-editor")) {
        this.handleTyping();
      }
    };

    document.addEventListener("keydown", handleKeyPress);
    this.currentKeyPressHandler = handleKeyPress;
  }

  handleTyping() {
    // Clear existing timers
    if (this.delayTimer) {
      clearTimeout(this.delayTimer);
      this.delayTimer = null;
    }
    if (this.fadeInterval) {
      clearInterval(this.fadeInterval);
      this.fadeInterval = null;
    }

    // Start fade immediately if delay is 0, otherwise use delay timer
    if (this.settings.fadeDelaySeconds <= 0) {
      this.startFade();
    } else {
      // Show text immediately for delayed fades
      this.setContentOpacity(1);
      this.delayTimer = setTimeout(() => {
        this.startFade();
      }, this.settings.fadeDelaySeconds * 1000);
    }
  }

  startFade() {
    if (!this.settings.enabled) return;

    // Calculate actual fade duration (total time minus delay)
    const actualFadeDuration = Math.max(
      0.1,
      this.settings.fadeLengthSeconds - this.settings.fadeDelaySeconds
    );

    // Implement gradual fade over the actual fade duration
    const targetFPS = 60;
    const targetStepDuration = 1000 / targetFPS; // ~16.67ms for 60fps
    const fadeSteps = Math.max(
      10,
      Math.round((actualFadeDuration * 1000) / targetStepDuration)
    );
    const stepDuration = (actualFadeDuration * 1000) / fadeSteps; // Use exact division for smooth timing

    console.log(
      "Fade settings - targetFPS:",
      targetFPS,
      "targetStepDuration:",
      targetStepDuration,
      "ms",
      "calculatedSteps:",
      fadeSteps,
      "actualStepDuration:",
      stepDuration,
      "ms"
    );

    let currentStep = 0;
    const fadeInterval = setInterval(() => {
      currentStep++;
      const opacity = Math.max(0, Math.min(1, 1 - currentStep / fadeSteps));
      const roundedOpacity = Math.round(opacity * 1000) / 1000; // Round to 3 decimal places
      this.setContentOpacity(roundedOpacity);

      if (currentStep >= fadeSteps) {
        clearInterval(fadeInterval);
        this.fadeInterval = null;
      }
    }, stepDuration);

    // Store the interval reference
    this.fadeInterval = fadeInterval;
  }

  startSprint() {
    this.sprintStartTime = Date.now();
    const sprintDurationMs = this.settings.sprintLengthMinutes * 60 * 1000;

    this.sprintTimer = setTimeout(() => {
      this.completeSprint();
    }, sprintDurationMs);

    // Start countdown updates
    this.startSprintCountdown();
  }

  startSprintCountdown() {
    // Update status bar every second
    this.sprintCountdownInterval = setInterval(() => {
      this.updateStatusBar();
    }, 1000);
  }

  stopSprint() {
    if (this.sprintTimer) {
      clearTimeout(this.sprintTimer);
      this.sprintTimer = null;
    }
    if (this.sprintCountdownInterval) {
      clearInterval(this.sprintCountdownInterval);
      this.sprintCountdownInterval = null;
    }
    this.sprintStartTime = null;
    this.updateStatusBar(); // Update status bar to show normal state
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
        // If sprint is active, stop it and disable fade; otherwise toggle fade feature
        if (this.sprintTimer && this.sprintStartTime) {
          this.stopSprint();
          this.settings.enabled = false;
          this.removeTextStyling();
          this.clearFadeTimers();
          this.setContentOpacity(1);
          this.updateStatusBar();
          this.saveSettings();
          new Notice("Sprint stopped 🐺", 2000);
        } else {
          this.toggleWolfWriter();
        }
      });
    }
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  onunload() {
    console.log("Wolf Writer plugin unloaded");
    this.stopSprint();
    this.clearFadeTimers();

    // Remove document event listener
    if (this.currentKeyPressHandler) {
      document.removeEventListener("keydown", this.currentKeyPressHandler);
    }
  }

  clearFadeTimers() {
    if (this.delayTimer) {
      clearTimeout(this.delayTimer);
      this.delayTimer = null;
    }
    if (this.fadeInterval) {
      clearInterval(this.fadeInterval);
      this.fadeInterval = null;
    }
  }
}

module.exports = WolfWriterPlugin;
