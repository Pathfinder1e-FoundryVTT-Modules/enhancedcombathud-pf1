import {getTokenDocument, isUnchainedActionEconomy, refundActions, useAction, useUnchainedAction} from "../util.mjs";

// Movement without the possibility to take a 5-foot step
const NO_STEP_MODES = new Set(["crawl", "climb", "swim"]);

export function movementHud(ARGON) {
    return class Pathfinder1eMovementHud extends ARGON.MovementHud {
        constructor(...args) {
            super(...args);
            this.triggerCount = 0;
            this.usedActions = [];
        }

        /**
         * Foundry only records the movement of tokens that are part of the combat.
         */
        get isTracked() {
            return !!getTokenDocument(this.token)?.combatant;
        }

        get isTurn() {
            const tokenId = getTokenDocument(this.token)?.id;
            return !!tokenId && game.combat?.combatant?.tokenId === tokenId;
        }

        get movementMode() {
            return getTokenDocument(this.token)?.movementAction || "walk";
        }

        get movementMax() {
            return this.getMovementSpaces(this.movementMode);
        }

        /**
         * The amount of spaces that can be moved with a single move action.
         */
        getMovementSpaces(mode) {
            const speed = (type) => this.actor?.system.movement?.[type]?.total || 0;
            const land = speed("land");

            // Speeds are always stored in feet
            switch (mode) {
                case "crawl":
                    return 1;

                case "climb":
                case "swim":
                    // Without a natural speed, using the skill allows moving at a quarter of the land speed
                    return Math.floor(speed(mode) / 5) || Math.max(Math.floor(land / 5 / 4), 1);

                case "fly":
                case "burrow":
                    return Math.floor((speed(mode) || land) / 5);

                case "jump":
                    return Math.floor(Math.max(land, speed("fly")) / 5);

                default:
                    return Math.floor(land / 5);
            }
        }

        updateMovementUsed() {
            const history = getTokenDocument(this.token)?.movementHistory ?? [];

            const spaces = {};
            for (const {action, cost} of history) {
                if (cost > 0) spaces[action] = (spaces[action] ?? 0) + cost / canvas.dimensions.distance;
            }

            // Every movement mode has its own speed, so only the share of the move action is comparable between them
            const modes = Object.keys(spaces);
            const moves = modes.reduce((total, mode) => total + spaces[mode] / this.getMovementSpaces(mode), 0);
            // Prevents floating point errors from counting as additional movement
            this.movesUsed = Number.isFinite(moves) ? Math.round(moves * 1000) / 1000 : 0;
            this.movementUsed = Math.ceil(Math.round(this.movesUsed * this.movementMax * 100) / 100);

            this.isStep = modes.length === 1
                && !NO_STEP_MODES.has(modes[0])
                && this.getMovementSpaces(modes[0]) > 1
                && Math.round(spaces[modes[0]] * 100) / 100 <= 1;
        }

        /**
         * Update the displayed movement if the movement mode or speed is no longer the displayed one.
         */
        refreshSpeed() {
            if (!this.element?.querySelector(".movement-spaces")) return;
            if (this.displayedMode !== this.movementMode) this.render();
            else if (this.displayedMax !== this.movementMax) this.updateMovement();
        }

        updateMovement() {
            this.displayedMode = this.movementMode;
            this.displayedMax = this.movementMax;

            this.element.classList.toggle("untracked", !this.isTracked);
            if (!this.isTracked) {
                this.element.dataset.tooltip = game.i18n.localize("ECHPF1.Movement.NotInCombatHint");
                const label = document.createElement("span");
                label.classList.add("untracked-label");
                label.innerText = game.i18n.localize("ECHPF1.Movement.NotInCombat");
                this.element.querySelector(".movement-spaces").replaceChildren(label);
                this._resetActions();
                return;
            }

            delete this.element.dataset.tooltip;
            super.updateMovement();
            this._updateActions();
        }

        /**
         * Spend or return actions, so they match the current movement.
         */
        _updateActions() {
            if (!game.combat?.started) return;

            // Movement outside the own turn does not cost any actions. Foundry clears the movement when the next turn
            // starts, which must not return the actions of the turn that has just ended.
            if (!this.isTurn) {
                this._resetActions();
                return;
            }

            const isUnchained = isUnchainedActionEconomy();
            // Without unchained action economy, moving a single space is considered a 5-foot step
            const required = !isUnchained && this.isStep ? 0 : Math.min(Math.ceil(this.movesUsed), isUnchained ? 3 : 2);

            while (this.triggerCount < required) {
                this.usedActions.push(isUnchained
                    ? useUnchainedAction("action")
                    : useAction(this.triggerCount === 0 ? "move" : "standard"));
                this.triggerCount++;
            }

            while (this.triggerCount > required) {
                refundActions(this.usedActions.pop());
                this.triggerCount--;
            }
        }

        _resetActions() {
            this.triggerCount = 0;
            this.usedActions = [];
        }

        _onNewRound(combat, updates) {
            super._onNewRound(combat, updates);
            this._resetActions();
        }

        _onCombatEnd(combat, updates) {
            super._onCombatEnd(combat, updates);
            this._resetActions();
        }
    }
}
