import {inherit} from "../../util.mjs";

export function accordionPanel(ARGON) {
    return class Pathfinder1eAccordionPanel extends ARGON.MAIN.BUTTON_PANELS.ACCORDION.AccordionPanel {
        get actionType() {
            return inherit(this, "actionType");
        }

        get isUnchained() {
            return inherit(this, "isUnchained");
        }

        async toggleDefaults() {
            // The fantasy style displays all categories at once
            if (ui.ARGON.isFantasy) return super.toggleDefaults();

            this._subPanels[0]?.toggle(true);
        }

        hideAll() {
            for (const panel of this._subPanels) {
                if (panel.visible) panel.toggle(false);
            }
        }
    }
}

export function accordionPanelCategory(ARGON) {
    return class Pathfinder1eAccordionPanelCategory extends ARGON.MAIN.BUTTON_PANELS.ACCORDION.AccordionPanelCategory {
        get actionType() {
            return inherit(this, "actionType");
        }

        get isUnchained() {
            return inherit(this, "isUnchained");
        }

        get buttonMultipliers() {
            return [2, 3, 4, 5, 6, 7];
        }

        toggle(toggle, noTransition = false) {
            if (!ui.ARGON.isFantasy && !this.visible) this.parent.hideAll();

            super.toggle(toggle, noTransition);
        }
    }
}
