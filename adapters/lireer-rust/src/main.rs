use std::io::{self, Read};
use std::time::Instant;

use ricochet_board::{
    Board, Direction, Field, Position, Robot, RobotPositions, Round, Symbol, Target,
};
use ricochet_solver::util::LeastMovesBoard;
use ricochet_solver::{AStar, Solver};

const SIZE: u16 = 16;

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();
    let mut lines = input.lines();
    let grid = lines.next().unwrap().trim();
    let robots = lines.next().unwrap();
    let target_line = lines.next().unwrap();

    let mut walls = vec![vec![Field::default(); SIZE as usize]; SIZE as usize];
    for (index, nibble) in grid.chars().enumerate() {
        let bits = nibble.to_digit(16).expect("the wall grid must be hexadecimal");
        let x = (index as u16 % SIZE) as usize;
        let y = (index as u16 / SIZE) as usize;
        walls[x][y] = Field {
            down: bits & 4 != 0,
            right: bits & 2 != 0,
        };
    }
    let board = Board::new(walls);

    let cells: Vec<u16> = robots
        .split_whitespace()
        .map(|cell| cell.parse().unwrap())
        .collect();
    let positions = RobotPositions::from_tuples(&[
        (cells[0] % SIZE, cells[0] / SIZE),
        (cells[1] % SIZE, cells[1] / SIZE),
        (cells[2] % SIZE, cells[2] / SIZE),
        (cells[3] % SIZE, cells[3] / SIZE),
    ]);

    let mut target_parts = target_line.split_whitespace();
    let target_index: u16 = target_parts.next().unwrap().parse().unwrap();
    let target = match target_parts.next().unwrap() {
        "red" => Target::Red(Symbol::Circle),
        "blue" => Target::Blue(Symbol::Circle),
        "green" => Target::Green(Symbol::Circle),
        "yellow" => Target::Yellow(Symbol::Circle),
        "any" => Target::Spiral,
        other => panic!("unknown target colour {other}"),
    };
    let target_position = Position::new(target_index % SIZE, target_index / SIZE);

    let started = Instant::now();
    if LeastMovesBoard::new(&board, target_position).is_unsolvable(&positions, target) {
        println!("-1 {}", elapsed_ms(started));
        return;
    }

    let round = Round::new(board, target, target_position);
    let path = AStar::new().solve(&round, positions);

    let mut out = format!("{} {}", path.len(), elapsed_ms(started));
    for (robot, direction) in path.movements() {
        out.push(' ');
        out.push_str(&format!("{}{}", robot_index(*robot), direction_char(*direction)));
    }
    println!("{out}");
}

fn elapsed_ms(started: Instant) -> String {
    format!("{:.3}", started.elapsed().as_secs_f64() * 1000.0)
}

fn robot_index(robot: Robot) -> u8 {
    match robot {
        Robot::Red => 0,
        Robot::Blue => 1,
        Robot::Green => 2,
        Robot::Yellow => 3,
    }
}

fn direction_char(direction: Direction) -> char {
    match direction {
        Direction::Up => 'N',
        Direction::Down => 'S',
        Direction::Right => 'E',
        Direction::Left => 'W',
    }
}
