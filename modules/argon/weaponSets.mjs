export function weaponSets(ARGON) {
    return class Pathfinder1eWeaponSets extends ARGON.WeaponSets {
        async _onSetChange({sets, active}) {
            // Weapons are intentionally not equipped or unequipped when switching sets
        }

        /**
         * Slots contain item IDs, but might hold UUIDs if set by anything else.
         */
        _resolveItem(reference) {
            if (typeof reference !== "string") return null;
            return this.actor.items.get(reference.split(".").pop()) ?? null;
        }

        /**
         * Get the item itself, or the first attack linked to it. Weapons usually have no linked attack, but can
         * attack on their own.
         */
        _findAttack(item) {
            if (item?.type === "attack") return item;

            for (const link of item?.system.links?.children ?? []) {
                const linked = this._resolveItem(link.uuid);
                if (linked?.type === "attack") return linked;
            }

            return item?.hasAttack ? item : null;
        }

        async _onDrop(event) {
            event.preventDefault();
            event.stopPropagation();
            const {set, slot} = event.currentTarget.dataset;

            let data;
            try {
                data = JSON.parse(event.dataTransfer.getData("text/plain"));
            } catch {
                return;
            }
            if (data?.type !== "Item" && !(data?.type === "ArgonPin" && data.documentName === "Item")) return;

            const attack = this._findAttack(this._resolveItem(data.uuid));
            if (!attack) {
                ui.notifications.warn(game.i18n.localize("ECHPF1.Error.CannotAddNonAttackAction"));
                return;
            }

            await this.actor.setFlag("enhancedcombathud", "weaponSets", {[set]: {[slot]: attack.id}});
            await this.render();
        }

        _onDragStart(event) {
            // Drag data has to be set synchronously, hence the use of the last resolved sets
            const {set, slot} = event.currentTarget.dataset;
            const uuid = this._sets?.[set]?.[slot]?.uuid;
            if (!uuid) return;
            event.dataTransfer.setData("text/plain", JSON.stringify({type: "Item", uuid}));
        }

        async _getSets() {
            const sets = await this.getDefaultSets();
            const stored = this.actor.getFlag("enhancedcombathud", "weaponSets") ?? {};

            for (const [set, slots] of Object.entries(stored)) {
                sets[set] ??= {primary: null, secondary: null};
                for (const slot of ["primary", "secondary"]) {
                    if (slots?.[slot] !== undefined) sets[set][slot] = this._resolveItem(slots[slot]);
                }
            }

            this._sets = sets;
            return sets;
        }

        async getDefaultSets() {
            const attacks = this.actor.itemTypes.attack;

            return {
                1: {
                    primary: attacks[0] || null,
                    secondary: attacks[1] || null
                },
                2: {
                    primary: attacks[2] || null,
                    secondary: attacks[3] || null
                },
                3: {
                    primary: attacks[4] || null,
                    secondary: attacks[5] || null
                },
            }
        }
    }
}
