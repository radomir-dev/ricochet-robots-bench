// Wraps Kwazinator/RobotSolver, a C solver written for robotreboot.com, into the adapter
// protocol.
//
// It speaks the same three-line text format as the other C adapters: a 256-nibble wall grid,
// four robot cells and the target cell. Beyond the JSON, this side does three things the C
// solver cannot: it names the target robot in slot 0, which is the only slot its win test
// looks at, it takes a time limit as a fourth line, and it reports how many nodes were visited.

#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

#define main robotreboot_main
#include "vendor/RobotSolver/ricochet.c"
#undef main

static void give_up(int signal) {
	(void)signal;
	_exit(3);
}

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

	if (fgets(line, sizeof line, stdin)) {
		unsigned int budget = 0;
		if (sscanf(line, "%u", &budget) == 1 && budget > 0) {
			signal(SIGALRM, give_up);
			alarm((budget + 999) / 1000);
		}
	}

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
