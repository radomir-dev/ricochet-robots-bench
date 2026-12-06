import driftingdroids.model.Board;
import driftingdroids.model.Move;
import driftingdroids.model.Solution;
import driftingdroids.model.Solver;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** DriftingDroids behind the adapter protocol, with the solver called directly instead of the GUI. */
public final class RrbAdapter {
    private static final String[] COLORS = {"red", "green", "blue", "yellow", "black"};
    private static final String[] DIRECTIONS = {"N", "E", "S", "W"};

    private static final class Unsupported extends Exception {
        Unsupported(String reason) {
            super(reason);
        }
    }

    private static final class Problem {
        final Board board;
        final List<String> colours;

        Problem(Board board, List<String> colours) {
            this.board = board;
            this.colours = colours;
        }
    }

    public static void main(String[] args) throws Exception {
        PrintStream protocol = System.out;
        System.setOut(System.err); // the solver logs to stdout; only the protocol line may go there.

        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        String request = in.readLine();
        try {
            protocol.println(answer(Json.object(Json.parse(request))));
        } catch (Unsupported unsupported) {
            protocol.println("{\"unsupported\":" + Json.quote(unsupported.getMessage()) + "}");
        } catch (Throwable failure) {
            failure.printStackTrace();
            System.exit(1);
        }
        protocol.flush();
    }

    private static String answer(Map<String, Object> request) throws Exception {
        Map<String, Object> puzzle = Json.object(request.get("puzzle"));
        if (!Json.array(puzzle.get("mirrors")).isEmpty()) {
            throw new Unsupported("DriftingDroids has no representation for mirrors");
        }

        Problem problem = build(puzzle);
        long started = System.nanoTime();

        int[] direct = problem.board.isSolution01() ? directMove(problem.board) : null;
        if (direct != null) return directAnswer(problem, direct, started);

        Solver solver = Solver.createInstance(problem.board);
        List<Solution> solutions = solver.execute();
        Solution best = solutions.get(0);
        String common = ",\"complete\":true,\"timeMs\":" + solver.getSolutionMilliSeconds() + "}";
        if (best.size() == 0) return "{\"depth\":-1,\"moves\":null" + common;
        return "{\"depth\":" + best.size() + ",\"moves\":" + moves(problem, best) + common;
    }

    private static Problem build(Map<String, Object> puzzle) throws Unsupported {
        int width = Json.integer(puzzle.get("width"), "width");
        int height = Json.integer(puzzle.get("height"), "height");
        if (width < 3 || height < 3) throw new Unsupported("DriftingDroids boards are at least 3 by 3");
        Map<String, Object> robots = Json.object(puzzle.get("robots"));

        List<String> colours = new ArrayList<>();
        for (String colour : COLORS) {
            if (robots.containsKey(colour)) colours.add(colour);
        }
        int[] positions = new int[colours.size()];
        for (int slot = 0; slot < colours.size(); slot++) {
            positions[slot] = position(robots.get(colours.get(slot)), width);
        }

        Board board = Board.createBoardFreestyle(null, width, height, colours.size());
        applyWalls(board, puzzle, width, height);
        if (!board.setRobots(positions)) {
            throw new Unsupported("a robot stands in a cell sealed on all four sides");
        }

        Map<String, Object> target = Json.object(puzzle.get("target"));
        Object targetRobot = target.get("robot");
        int slot = targetRobot == null ? -1 : colours.indexOf(Json.string(targetRobot, "target.robot"));
        int goal = position(target.get("cell"), width);
        board.addGoal(goal, slot, Board.GOAL_CIRCLE);
        if (!board.setGoal(goal)) throw new Unsupported("the target cell cannot hold a goal");
        return new Problem(board, colours);
    }

    private static void applyWalls(Board board, Map<String, Object> puzzle, int width, int height) {
        int[] hWalls = walls(puzzle.get("hWalls"), height + 1);
        int[] vWalls = walls(puzzle.get("vWalls"), width + 1);
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int cell = y * width + x;
                if (((hWalls[y] >> x) & 1) != 0) board.setWall(cell, "N", true);
                if (((hWalls[y + 1] >> x) & 1) != 0) board.setWall(cell, "S", true);
                if (((vWalls[x + 1] >> y) & 1) != 0) board.setWall(cell, "E", true);
                if (((vWalls[x] >> y) & 1) != 0) board.setWall(cell, "W", true);
            }
        }
    }

    private static int[] walls(Object raw, int count) {
        List<Object> list = Json.array(raw);
        if (list.size() != count) throw new IllegalArgumentException("expected " + count + " wall rows");
        int[] result = new int[count];
        for (int i = 0; i < count; i++) result[i] = Json.integer(list.get(i), "wall row");
        return result;
    }

    private static int position(Object raw, int width) {
        Map<String, Object> cell = Json.object(raw);
        return Json.integer(cell.get("y"), "cell.y") * width + Json.integer(cell.get("x"), "cell.x");
    }

    /**
     * DriftingDroids refuses to finish a solution on a goal the active robot reaches in one
     * straight slide, so such boards are answered here instead; every other board goes through
     * its search. A null result means the board is not one of those.
     */
    private static int[] directMove(Board board) {
        int goal = board.getGoal().position;
        int goalRobot = board.getGoal().robotNumber;
        int[] robots = board.getRobotPositions();
        boolean[][] walls = board.getWalls();
        int[] increments = board.directionIncrement;

        for (int robot = 0; robot < robots.length; robot++) {
            if (goalRobot >= 0 && goalRobot != robot) continue;
            if (robots[robot] == goal) return new int[0];
        }
        for (int robot = 0; robot < robots.length; robot++) {
            if (goalRobot >= 0 && goalRobot != robot) continue;
            for (int dir = 0; dir < 4; dir++) {
                int from = robots[robot];
                int to = from;
                while (!walls[dir][to]) {
                    int next = to + increments[dir];
                    if (occupied(robots, next)) break;
                    to = next;
                }
                if (to == goal && to != from) return new int[]{robot, dir};
            }
        }
        return null;
    }

    private static boolean occupied(int[] robots, int position) {
        for (int robot : robots) {
            if (robot == position) return true;
        }
        return false;
    }

    private static String directAnswer(Problem problem, int[] move, long started) {
        long elapsed = (System.nanoTime() - started) / 1_000_000L;
        if (move.length == 0) return "{\"depth\":0,\"moves\":[],\"complete\":true,\"timeMs\":" + elapsed + "}";
        String robot = Json.quote(problem.colours.get(move[0]));
        String dir = Json.quote(DIRECTIONS[move[1]]);
        return "{\"depth\":1,\"moves\":[{\"robot\":" + robot + ",\"dir\":" + dir
                + "}],\"complete\":true,\"timeMs\":" + elapsed + "}";
    }

    private static String moves(Problem problem, Solution solution) {
        StringBuilder out = new StringBuilder("[");
        solution.resetMoves();
        Move move;
        boolean first = true;
        while ((move = solution.getNextMove()) != null) {
            if (!first) out.append(',');
            first = false;
            out.append("{\"robot\":").append(Json.quote(problem.colours.get(move.robotNumber)))
                    .append(",\"dir\":").append(Json.quote(DIRECTIONS[move.direction])).append('}');
        }
        return out.append(']').toString();
    }
}
