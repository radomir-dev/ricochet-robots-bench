// Wraps fogleman/Ricochet, a C solver, into the adapter protocol.
//
// The C program speaks a three-line text format instead of JSON: a 256-nibble wall grid, four
// robot cells and the target cell. This side does the JSON, the coordinate conversion and the
// robot-count shuffling the C solver's fixed arrays cannot do.

#include <stdio.h>
#include <string.h>

#define main ricochet_main
#include "vendor/Ricochet/ricochet.c"
#undef main

static char direction_char(unsigned int direction) {
	switch (direction) {
		case NORTH: return 'N';
		case EAST: return 'E';
		case SOUTH: return 'S';
		default: return 'W';
	}
}

int main(void) {
	static Game game;
	static char line[1024];
	memset(&game, 0, sizeof game);

	if (!fgets(line, sizeof line, stdin) || strlen(line) < 256) return 1;
	for (int cell = 0; cell < 256; cell++) {
		char c = line[cell];
		int value = c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'f' ? c - 'a' + 10 : -1;
		if (value < 0) return 2;
		game.grid[cell] = (unsigned int)value;
	}

	if (!fgets(line, sizeof line, stdin)) return 1;
	if (sscanf(line, "%u %u %u %u", &game.robots[0], &game.robots[1], &game.robots[2], &game.robots[3]) != 4) return 3;

	if (!fgets(line, sizeof line, stdin)) return 1;
	if (sscanf(line, "%u", &game.token) != 1) return 4;

	for (int robot = 0; robot < 4; robot++) SET_ROBOT(game.grid[game.robots[robot]]);

	unsigned char path[MAX_DEPTH];
	unsigned int depth = search(&game, path, NULL);
	printf("%u %u", depth, _nodes);
	for (unsigned int i = 0; i < depth; i++) {
		printf(" %u%c", (path[i] >> 4) & 0x0f, direction_char(path[i] & 0x0f));
	}
	putchar('\n');
	return 0;
}
