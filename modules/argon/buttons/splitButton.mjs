import {inherit} from "../../util.mjs";

export function splitButton(ARGON) {
    return class Pathfinder1eSplitButton extends ARGON.MAIN.BUTTONS.SplitButton {
        get isValid() {
            return this.button1?.isValid || this.button2?.isValid;
        }

        get actionType() {
            return inherit(this, "actionType");
        }

        get colorScheme() {
            return inherit(this, "colorScheme") ?? null;
        }

        get isUnchained() {
            return inherit(this, "isUnchained");
        }
    }
}
